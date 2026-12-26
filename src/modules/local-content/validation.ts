import {
  LOCAL_CONTENT_RELATION_TYPES,
  OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES,
  type LocalContentAdminRelationInput,
  type LocalContentRelationType,
  type OwnerSuppliedLocalContentFamily,
  type OwnerSuppliedLocalContentInput,
} from "./contracts";

export type LocalContentValidationIssue =
  | "not-an-object"
  | "unknown-field"
  | "invalid-family"
  | "invalid-title"
  | "invalid-slug"
  | "reserved-slug"
  | "invalid-summary"
  | "invalid-body"
  | "invalid-relations"
  | "invalid-relation";

export type LocalContentValidationResult =
  | Readonly<{ success: true; data: OwnerSuppliedLocalContentInput }>
  | Readonly<{
      success: false;
      field: string;
      issue: LocalContentValidationIssue;
    }>;

const TITLE_LIMIT = 200;
const SLUG_LIMIT = 120;
const SUMMARY_LIMIT = 500;
const BODY_LIMIT = 20_000;
const MAX_RELATIONS = 50;

const relationSet = new Set<string>(LOCAL_CONTENT_RELATION_TYPES);
const ownerFamilySet = new Set<string>(OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES);

export class InvalidLocalContentRelationError extends TypeError {
  constructor() {
    super("The selected local content relationship is invalid.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizedText(
  value: unknown,
  limit: number,
): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (
    normalized.length === 0 ||
    Array.from(normalized).length > limit ||
    normalized.includes("\u0000")
  ) {
    return null;
  }
  return normalized;
}

function parseRelation(value: unknown): LocalContentAdminRelationInput | null {
  if (!isRecord(value)) return null;
  if (
    Object.keys(value).some(
      (key) => key !== "targetPublicId" && key !== "relationship",
    )
  ) {
    return null;
  }
  const targetPublicId =
    typeof value.targetPublicId === "string" ? value.targetPublicId.trim() : "";
  const relationship =
    typeof value.relationship === "string" ? value.relationship : "";
  if (
    targetPublicId.length === 0 ||
    targetPublicId.length > 100 ||
    targetPublicId.includes("\u0000") ||
    !relationSet.has(relationship)
  ) {
    return null;
  }
  return {
    targetPublicId,
    relationship: relationship as LocalContentRelationType,
  };
}

export function isOwnerSuppliedFamily(
  value: unknown,
): value is OwnerSuppliedLocalContentFamily {
  return typeof value === "string" && ownerFamilySet.has(value);
}

export function validateOwnerSuppliedLocalContentInput(
  value: unknown,
): LocalContentValidationResult {
  if (!isRecord(value)) {
    return { success: false, field: "record", issue: "not-an-object" };
  }

  const allowedFields = new Set([
    "family",
    "slug",
    "title",
    "summary",
    "body",
    "relations",
  ]);
  if (Object.keys(value).some((key) => !allowedFields.has(key))) {
    return { success: false, field: "record", issue: "unknown-field" };
  }

  if (!isOwnerSuppliedFamily(value.family)) {
    return { success: false, field: "family", issue: "invalid-family" };
  }

  const title = normalizedText(value.title, TITLE_LIMIT);
  if (!title) {
    return { success: false, field: "title", issue: "invalid-title" };
  }
  const slug =
    typeof value.slug === "string" ? value.slug.trim().toLowerCase() : "";
  if (
    slug.length === 0 ||
    slug.length > SLUG_LIMIT ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug)
  ) {
    return { success: false, field: "slug", issue: "invalid-slug" };
  }
  if (slug === "homepage" && value.family !== "information") {
    return { success: false, field: "slug", issue: "reserved-slug" };
  }

  const summary = normalizedText(value.summary, SUMMARY_LIMIT);
  if (!summary) {
    return { success: false, field: "summary", issue: "invalid-summary" };
  }
  const body = normalizedText(value.body, BODY_LIMIT);
  if (!body) {
    return { success: false, field: "body", issue: "invalid-body" };
  }
  if (!Array.isArray(value.relations) || value.relations.length > MAX_RELATIONS) {
    return { success: false, field: "relations", issue: "invalid-relations" };
  }

  const relations: LocalContentAdminRelationInput[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.relations.length; index += 1) {
    const relation = parseRelation(value.relations[index]);
    if (!relation) {
      return {
        success: false,
        field: `relations.${index}`,
        issue: "invalid-relation",
      };
    }
    const identity = `${relation.relationship}:${relation.targetPublicId}`;
    if (seen.has(identity)) {
      return {
        success: false,
        field: `relations.${index}`,
        issue: "invalid-relation",
      };
    }
    seen.add(identity);
    relations.push(relation);
  }

  return {
    success: true,
    data: { family: value.family, slug, title, summary, body, relations },
  };
}

/**
 * Allow only pairings represented by existing, meaningful contract edges.
 * The location parent/association graph is intentionally family-neutral in
 * direction: existing local location reads represent city-to-child edges.
 */
export function isSafeLocalContentRelation(
  sourceFamily: OwnerSuppliedLocalContentFamily,
  targetFamily: OwnerSuppliedLocalContentFamily,
  relationship: LocalContentRelationType,
): boolean {
  if (relationship === "related") return true;
  if (
    relationship === "parent" ||
    relationship === "located_in" ||
    relationship === "associated_with"
  ) {
    return sourceFamily === "location" && targetFamily === "location";
  }
  return sourceFamily === "editorial" && targetFamily === "author";
}
