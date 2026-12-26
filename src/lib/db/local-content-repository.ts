import "server-only";

import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  eq,
  inArray,
  notExists,
  notInArray,
  or,
} from "drizzle-orm";
import { alias, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import type {
  LocalContentAdminEntry,
  LocalContentAdminListQuery,
  LocalContentEntryDetail,
  LocalContentEntrySummary,
  LocalContentFamily,
  LocalContentLocationChildKind,
  LocalContentLocationChildSummary,
  LocalContentListQuery,
  LocalContentListResult,
  LocalContentProvenance,
  OwnerSuppliedLocalContentFamily,
  OwnerSuppliedLocalContentInput,
} from "@/modules/local-content/contracts";
import type { LocalContentRepositoryPort } from "@/modules/local-content/repository-port";
import {
  transitionLocalContent,
  type LocalContentLifecycleOperation,
} from "@/modules/local-content/lifecycle";
import { isSafeLocalContentRelation } from "@/modules/local-content/validation";
import { InvalidLocalContentRelationError } from "@/modules/local-content/validation";
import type { LocalDatabase } from "./client";
import {
  localContentEntries,
  localContentEntryRelations,
  localContentMedia,
} from "./schema";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const locationRelationByKind = {
  area: "parent",
  society: "associated_with",
} as const;

function publicEntryPredicate<
  TFamily extends AnySQLiteColumn,
  TProvenance extends AnySQLiteColumn,
  TPublication extends AnySQLiteColumn,
  TVisibility extends AnySQLiteColumn,
>(
  entry: {
    family: TFamily;
    provenance: TProvenance;
    publicationState: TPublication;
    visibilityState: TVisibility;
  },
  family: LocalContentFamily,
) {
  return and(
    eq(entry.family, family),
    eq(entry.provenance, "synthetic"),
    eq(entry.publicationState, "published"),
    eq(entry.visibilityState, "public"),
  );
}

function locationRelationType(kind: LocalContentLocationChildKind) {
  if (kind === "area" || kind === "society") {
    return locationRelationByKind[kind];
  }
  throw new TypeError("Local content location kind must be area or society.");
}

function validateSlug(slug: string, label: string): void {
  if (
    typeof slug !== "string" ||
    slug.length === 0 ||
    slug !== slug.trim() ||
    slug !== slug.toLowerCase() ||
    /[\s/\\?#%\u0000]/u.test(slug)
  ) {
    throw new TypeError(`${label} must be a normalized local-content slug.`);
  }
}

function validatePublicId(publicId: string): void {
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 100 ||
    publicId !== publicId.trim() ||
    publicId.includes("\u0000")
  ) {
    throw new TypeError("Local content identifier is invalid.");
  }
}

function toSummary(row: {
  publicId: string;
  family: LocalContentFamily;
  slug: string;
  title: string;
  summary: string;
  provenance: LocalContentProvenance;
}): LocalContentEntrySummary {
  return {
    publicId: row.publicId,
    family: row.family,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    provenance: row.provenance,
    isSynthetic: row.provenance === "synthetic",
    isIndexable: false,
  };
}

function normalizedPagination(query: LocalContentListQuery): {
  page: number;
  pageSize: number;
} {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new RangeError("Local content page must be a positive safe integer.");
  }
  if (
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_PAGE_SIZE ||
    !Number.isSafeInteger((page - 1) * pageSize)
  ) {
    throw new RangeError(
      `Local content page size must be between 1 and ${MAX_PAGE_SIZE}.`,
    );
  }
  return { page, pageSize };
}

function toAdminEntry(row: {
  publicId: string;
  family: OwnerSuppliedLocalContentFamily;
  slug: string;
  title: string;
  summary: string;
  body: string;
  publicationState: LocalContentAdminEntry["publicationState"];
  visibilityState: LocalContentAdminEntry["visibilityState"];
  relations: LocalContentAdminEntry["relations"];
}): LocalContentAdminEntry {
  return {
    publicId: row.publicId,
    family: row.family,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    provenance: "owner_supplied",
    publicationState: row.publicationState,
    visibilityState: row.visibilityState,
    isIndexable: false,
    relations: row.relations,
  };
}

async function getOwnerEntryById(
  database: Pick<LocalDatabase, "select">,
  publicId: string,
): Promise<LocalContentAdminEntry | null> {
  const rows = await database
    .select({
      entryPk: localContentEntries.entryPk,
      publicId: localContentEntries.publicId,
      family: localContentEntries.family,
      slug: localContentEntries.slug,
      title: localContentEntries.title,
      summary: localContentEntries.summary,
      body: localContentEntries.body,
      publicationState: localContentEntries.publicationState,
      visibilityState: localContentEntries.visibilityState,
    })
    .from(localContentEntries)
    .where(
      and(
        eq(localContentEntries.publicId, publicId),
        eq(localContentEntries.provenance, "owner_supplied"),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const relations = await database
    .select({
      targetPublicId: localContentEntries.publicId,
      relationship: localContentEntryRelations.relationType,
    })
    .from(localContentEntryRelations)
    .innerJoin(
      localContentEntries,
      eq(localContentEntryRelations.targetEntryPk, localContentEntries.entryPk),
    )
    .where(
      and(
        eq(localContentEntryRelations.sourceEntryPk, row.entryPk),
        eq(localContentEntries.provenance, "owner_supplied"),
      ),
    )
    .orderBy(
      asc(localContentEntryRelations.sortOrder),
      asc(localContentEntryRelations.relationPk),
    );

  return toAdminEntry({
    ...row,
    family: row.family as OwnerSuppliedLocalContentFamily,
    relations,
  });
}

async function validateAndWriteRelations(
  transaction: Parameters<Parameters<LocalDatabase["transaction"]>[0]>[0],
  sourceEntryPk: number,
  sourcePublicId: string,
  sourceFamily: OwnerSuppliedLocalContentFamily,
  input: OwnerSuppliedLocalContentInput,
  now: string,
): Promise<void> {
  for (const [sortOrder, relation] of input.relations.entries()) {
    if (relation.targetPublicId === sourcePublicId) {
      throw new InvalidLocalContentRelationError();
    }
    const targetRows = await transaction
      .select({
        entryPk: localContentEntries.entryPk,
        family: localContentEntries.family,
      })
      .from(localContentEntries)
      .where(
        and(
          eq(localContentEntries.publicId, relation.targetPublicId),
          eq(localContentEntries.provenance, "owner_supplied"),
        ),
      )
      .limit(1);
    const target = targetRows[0];
    if (
      !target ||
      !isSafeLocalContentRelation(
        sourceFamily,
        target.family as OwnerSuppliedLocalContentFamily,
        relation.relationship,
      )
    ) {
      throw new InvalidLocalContentRelationError();
    }
    await transaction.insert(localContentEntryRelations).values({
      sourceEntryPk,
      targetEntryPk: target.entryPk,
      relationType: relation.relationship,
      sortOrder,
      createdAt: now,
    });
  }
}

async function keepOwnerMediaPrivate(
  transaction: Parameters<Parameters<LocalDatabase["transaction"]>[0]>[0],
  ownerEntryPk: number,
  now: string,
): Promise<void> {
  await transaction
    .update(localContentMedia)
    .set({
      accessState: "private",
      publicPreviewEligible: 0,
      updatedAt: now,
    })
    .where(eq(localContentMedia.ownerEntryPk, ownerEntryPk));
}

export function createLocalContentRepository(
  database: LocalDatabase,
): LocalContentRepositoryPort {
  return {
    async list(query): Promise<LocalContentListResult> {
      const { page, pageSize } = normalizedPagination(query);
      const predicate = publicEntryPredicate(localContentEntries, query.family);
      const [countRows, rows] = await Promise.all([
        database.select({ total: count() }).from(localContentEntries).where(predicate),
        database
          .select({
            publicId: localContentEntries.publicId,
            family: localContentEntries.family,
            slug: localContentEntries.slug,
            title: localContentEntries.title,
            summary: localContentEntries.summary,
            provenance: localContentEntries.provenance,
          })
          .from(localContentEntries)
          .where(predicate)
          .orderBy(asc(localContentEntries.slug))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);
      const totalResults = countRows[0]?.total ?? 0;
      return {
        items: rows.map((row) =>
          toSummary({
            ...row,
            family: row.family as LocalContentFamily,
            provenance: row.provenance as LocalContentProvenance,
          }),
        ),
        page,
        pageSize,
        totalResults,
        totalPages: Math.ceil(totalResults / pageSize),
      };
    },

    async getBySlug(
      family: LocalContentFamily,
      slug: string,
    ): Promise<LocalContentEntryDetail | null> {
      validateSlug(slug, "Local content slug");
      const rows = await database
        .select({
          entryPk: localContentEntries.entryPk,
          publicId: localContentEntries.publicId,
          family: localContentEntries.family,
          slug: localContentEntries.slug,
          title: localContentEntries.title,
          summary: localContentEntries.summary,
          body: localContentEntries.body,
          provenance: localContentEntries.provenance,
        })
        .from(localContentEntries)
        .where(
          and(
            publicEntryPredicate(localContentEntries, family),
            eq(localContentEntries.slug, slug),
          ),
        )
        .limit(1);
      const row = rows[0];
      if (!row) return null;

      const relatedRows = await database
        .select({
          relationship: localContentEntryRelations.relationType,
          publicId: localContentEntries.publicId,
          family: localContentEntries.family,
          slug: localContentEntries.slug,
          title: localContentEntries.title,
          summary: localContentEntries.summary,
          provenance: localContentEntries.provenance,
        })
        .from(localContentEntryRelations)
        .innerJoin(
          localContentEntries,
          eq(
            localContentEntryRelations.targetEntryPk,
            localContentEntries.entryPk,
          ),
        )
        .where(
          and(
            eq(localContentEntryRelations.sourceEntryPk, row.entryPk),
            eq(localContentEntries.provenance, "synthetic"),
            eq(localContentEntries.publicationState, "published"),
            eq(localContentEntries.visibilityState, "public"),
          ),
        )
        .orderBy(
          asc(localContentEntryRelations.sortOrder),
          asc(localContentEntryRelations.relationPk),
        );

      return {
        ...toSummary({
          ...row,
          family: row.family as LocalContentFamily,
          provenance: row.provenance as LocalContentProvenance,
        }),
        body: row.body,
        relatedEntries: relatedRows.map((related) => ({
          relationship: related.relationship,
          entry: toSummary({
            ...related,
            family: related.family as LocalContentFamily,
            provenance: related.provenance as LocalContentProvenance,
          }),
        })),
      };
    },

    async listLocationCities(): Promise<readonly LocalContentEntrySummary[]> {
      const childRelation = alias(
        localContentEntryRelations,
        "city_child_relation",
      );
      const parentCity = alias(localContentEntries, "city_child_parent");
      const rows = await database
        .select({
          publicId: localContentEntries.publicId,
          family: localContentEntries.family,
          slug: localContentEntries.slug,
          title: localContentEntries.title,
          summary: localContentEntries.summary,
          provenance: localContentEntries.provenance,
        })
        .from(localContentEntries)
        .where(
          and(
            publicEntryPredicate(localContentEntries, "location"),
            notExists(
              database
                .select({ relationPk: childRelation.relationPk })
                .from(childRelation)
                .innerJoin(
                  parentCity,
                  eq(childRelation.sourceEntryPk, parentCity.entryPk),
                )
                .where(
                  and(
                    eq(childRelation.targetEntryPk, localContentEntries.entryPk),
                    publicEntryPredicate(parentCity, "location"),
                    inArray(childRelation.relationType, [
                      "parent",
                      "associated_with",
                    ]),
                  ),
                ),
            ),
          ),
        )
        .orderBy(asc(localContentEntries.slug));

      return rows.map((row) =>
        toSummary({
          ...row,
          family: row.family as LocalContentFamily,
          provenance: row.provenance as LocalContentProvenance,
        }),
      );
    },

    async listLocationChildren(
      kind: LocalContentLocationChildKind,
    ): Promise<readonly LocalContentLocationChildSummary[]> {
      const relationType = locationRelationType(kind);
      const relation = alias(localContentEntryRelations, "location_child_relation");
      const city = alias(localContentEntries, "location_child_city");
      const child = alias(localContentEntries, "location_child_entry");
      const incomingRelation = alias(
        localContentEntryRelations,
        "location_child_incoming_relation",
      );
      const incomingParent = alias(
        localContentEntries,
        "location_child_incoming_parent",
      );
      const rows = await database
        .select({
          publicId: child.publicId,
          family: child.family,
          slug: child.slug,
          title: child.title,
          summary: child.summary,
          provenance: child.provenance,
          parentCitySlug: city.slug,
        })
        .from(relation)
        .innerJoin(city, eq(relation.sourceEntryPk, city.entryPk))
        .innerJoin(child, eq(relation.targetEntryPk, child.entryPk))
        .where(
          and(
            eq(relation.relationType, relationType),
            publicEntryPredicate(city, "location"),
            publicEntryPredicate(child, "location"),
            notInArray(
              city.entryPk,
              database
                .select({ entryPk: incomingRelation.targetEntryPk })
                .from(incomingRelation)
                .innerJoin(
                  incomingParent,
                  eq(incomingRelation.sourceEntryPk, incomingParent.entryPk),
                )
                .where(
                  and(
                    publicEntryPredicate(incomingParent, "location"),
                    inArray(incomingRelation.relationType, [
                      "parent",
                      "associated_with",
                    ]),
                  ),
                ),
            ),
          ),
        )
        .orderBy(asc(city.slug), asc(relation.sortOrder), asc(child.slug));

      return rows.map((row) => ({
        citySlug: row.parentCitySlug,
        entry: toSummary({
          ...row,
          family: row.family as LocalContentFamily,
          provenance: row.provenance as LocalContentProvenance,
        }),
      }));
    },

    async isLocationChild(
      citySlug: string,
      childSlug: string,
      kind: LocalContentLocationChildKind,
    ): Promise<boolean> {
      validateSlug(citySlug, "City slug");
      validateSlug(childSlug, "Location child slug");
      const relationType = locationRelationType(kind);
      const relation = alias(localContentEntryRelations, "location_membership");
      const city = alias(localContentEntries, "location_membership_city");
      const child = alias(localContentEntries, "location_membership_child");
      const incomingRelation = alias(
        localContentEntryRelations,
        "location_membership_incoming_relation",
      );
      const incomingParent = alias(
        localContentEntries,
        "location_membership_incoming_parent",
      );
      const rows = await database
        .select({ relationPk: relation.relationPk })
        .from(relation)
        .innerJoin(city, eq(relation.sourceEntryPk, city.entryPk))
        .innerJoin(child, eq(relation.targetEntryPk, child.entryPk))
        .where(
          and(
            eq(relation.relationType, relationType),
            eq(city.slug, citySlug),
            eq(child.slug, childSlug),
            publicEntryPredicate(city, "location"),
            publicEntryPredicate(child, "location"),
            notInArray(
              city.entryPk,
              database
                .select({ entryPk: incomingRelation.targetEntryPk })
                .from(incomingRelation)
                .innerJoin(
                  incomingParent,
                  eq(incomingRelation.sourceEntryPk, incomingParent.entryPk),
                )
                .where(
                  and(
                    publicEntryPredicate(incomingParent, "location"),
                    inArray(incomingRelation.relationType, [
                      "parent",
                      "associated_with",
                    ]),
                  ),
                ),
            ),
          ),
        )
        .limit(1);

      return rows.length > 0;
    },

    async listAdmin(
      query: LocalContentAdminListQuery = {},
    ): Promise<readonly LocalContentAdminEntry[]> {
      const clauses = [eq(localContentEntries.provenance, "owner_supplied")];
      if (query.family) clauses.push(eq(localContentEntries.family, query.family));
      if (!query.includeArchived) {
        clauses.push(
          inArray(localContentEntries.publicationState, [
            "draft",
            "published",
            "unpublished",
          ]),
        );
      }
      const rows = await database
        .select({ publicId: localContentEntries.publicId })
        .from(localContentEntries)
        .where(and(...clauses))
        .orderBy(asc(localContentEntries.family), asc(localContentEntries.slug));
      const entries: LocalContentAdminEntry[] = [];
      for (const row of rows) {
        const entry = await getOwnerEntryById(database, row.publicId);
        if (entry) entries.push(entry);
      }
      return entries;
    },

    getAdminByPublicId(publicId) {
      validatePublicId(publicId);
      return getOwnerEntryById(database, publicId);
    },

    async createDraft(input, requestedPublicId): Promise<LocalContentAdminEntry> {
      const now = new Date().toISOString();
      const publicId = requestedPublicId ?? randomUUID();
      validatePublicId(publicId);
      const created = await database.transaction(async (transaction) => {
        const inserted = await transaction
          .insert(localContentEntries)
          .values({
            publicId,
            family: input.family,
            slug: input.slug,
            title: input.title,
            summary: input.summary,
            body: input.body,
            syntheticData: 0,
            provenance: "owner_supplied",
            publicationState: "draft",
            visibilityState: "private",
            isIndexable: 0,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ entryPk: localContentEntries.entryPk });
        const entryPk = inserted[0]?.entryPk;
        if (entryPk === undefined) {
          throw new Error("Local content draft could not be persisted.");
        }
        await validateAndWriteRelations(
          transaction,
          entryPk,
          publicId,
          input.family,
          input,
          now,
        );
        const entry = await getOwnerEntryById(transaction, publicId);
        if (!entry) {
          throw new Error("Local content draft could not be reloaded.");
        }
        return entry;
      });
      return created;
    },

    async updateEntry(publicId, input): Promise<LocalContentAdminEntry | null> {
      validatePublicId(publicId);
      const now = new Date().toISOString();
      const updated = await database.transaction(async (transaction) => {
        const existing = await transaction
          .select({
            entryPk: localContentEntries.entryPk,
            publicationState: localContentEntries.publicationState,
          })
          .from(localContentEntries)
          .where(
            and(
              eq(localContentEntries.publicId, publicId),
              eq(localContentEntries.provenance, "owner_supplied"),
              or(
                eq(localContentEntries.publicationState, "draft"),
                eq(localContentEntries.publicationState, "published"),
                eq(localContentEntries.publicationState, "unpublished"),
              ),
            ),
          )
          .limit(1);
        const entry = existing[0];
        if (!entry) return null;
        const entryPk = entry.entryPk;
        const nextState =
          entry.publicationState === "published" ? "draft" : entry.publicationState;
        await transaction
          .update(localContentEntries)
          .set({
            family: input.family,
            slug: input.slug,
            title: input.title,
            summary: input.summary,
            body: input.body,
            publicationState: nextState,
            visibilityState: "private",
            isIndexable: 0,
            updatedAt: now,
          })
          .where(eq(localContentEntries.entryPk, entryPk));
        await transaction
          .delete(localContentEntryRelations)
          .where(eq(localContentEntryRelations.sourceEntryPk, entryPk));
        await validateAndWriteRelations(
          transaction,
          entryPk,
          publicId,
          input.family,
          input,
          now,
        );
        if (entry.publicationState === "published") {
          await keepOwnerMediaPrivate(transaction, entryPk, now);
        }
        const reloaded = await getOwnerEntryById(transaction, publicId);
        if (!reloaded) {
          throw new Error("Local content entry could not be reloaded.");
        }
        return reloaded;
      });
      return updated;
    },

    async transitionEntry(
      publicId,
      operation,
    ): Promise<LocalContentAdminEntry | null> {
      return (await transitionLocalContentEntryWithOutcome(
        database,
        publicId,
        operation,
      )).entry;
    },

    async setOwnerMediaEligibility(ownerPublicId, eligible): Promise<void> {
      validatePublicId(ownerPublicId);
      if (eligible) {
        throw new TypeError("Owner-supplied media is not approved for public access.");
      }
      const owners = await database
        .select({ entryPk: localContentEntries.entryPk })
        .from(localContentEntries)
        .where(
          and(
            eq(localContentEntries.publicId, ownerPublicId),
            eq(localContentEntries.provenance, "owner_supplied"),
            eq(localContentEntries.publicationState, "published"),
            eq(localContentEntries.visibilityState, "public"),
          ),
        )
        .limit(1);
      const entryPk = owners[0]?.entryPk;
      if (entryPk === undefined) {
        throw new TypeError("Media can only be made eligible for visible owner content.");
      }
      await database.transaction((transaction) =>
        keepOwnerMediaPrivate(transaction, entryPk, new Date().toISOString()),
      );
    },
  };
}

const localContentTransitionTails = new WeakMap<
  LocalDatabase,
  Promise<void>
>();

async function serializeLocalContentTransition<T>(
  database: LocalDatabase,
  operation: () => Promise<T>,
): Promise<T> {
  const previous = localContentTransitionTails.get(database) ?? Promise.resolve();
  let release = (): void => undefined;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => current);
  localContentTransitionTails.set(database, tail);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (localContentTransitionTails.get(database) === tail) {
      localContentTransitionTails.delete(database);
    }
  }
}

export async function transitionLocalContentEntryWithOutcome(
  database: LocalDatabase,
  publicId: string,
  operation: LocalContentLifecycleOperation,
): Promise<Readonly<{
  entry: LocalContentAdminEntry | null;
  changed: boolean;
}>> {
  validatePublicId(publicId);
  const now = new Date().toISOString();
  return serializeLocalContentTransition(database, () =>
    database.transaction(async (transaction) => {
      const existing = await transaction
        .select({
          entryPk: localContentEntries.entryPk,
          publicationState: localContentEntries.publicationState,
        })
        .from(localContentEntries)
        .where(
          and(
            eq(localContentEntries.publicId, publicId),
            eq(localContentEntries.provenance, "owner_supplied"),
          ),
        )
        .limit(1);
      const entry = existing[0];
      if (!entry) return { entry: null, changed: false };
      if (operation === "publish" && entry.publicationState === "published") {
        return {
          entry: await getOwnerEntryById(transaction, publicId),
          changed: false,
        };
      }

      const transition = transitionLocalContent(
        entry.publicationState,
        operation,
      );
      if (!transition.success) {
        throw new TypeError(
          `Invalid local content lifecycle: ${transition.error}.`,
        );
      }
      await transaction
        .update(localContentEntries)
        .set({
          publicationState: transition.state.publicationState,
          visibilityState: transition.state.visibilityState,
          isIndexable: 0,
          updatedAt: now,
        })
        .where(eq(localContentEntries.entryPk, entry.entryPk));
      await keepOwnerMediaPrivate(
        transaction,
        entry.entryPk,
        now,
      );
      const reloaded = await getOwnerEntryById(transaction, publicId);
      if (!reloaded) {
        throw new Error("Local content entry could not be reloaded.");
      }
      return { entry: reloaded, changed: true };
    }),
  );
}
