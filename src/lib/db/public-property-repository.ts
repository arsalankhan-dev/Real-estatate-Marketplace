import "server-only";

import { and, asc, count, eq, inArray, isNull, notLike } from "drizzle-orm";
import type {
  PublicPropertyCard,
  PublicPropertyDetail,
  PublicPropertyImage,
  PublicPropertySearch,
  PublicSearchPage,
} from "@/modules/properties/public-catalog";
import { PROVISIONAL_PUBLIC_SEARCH_CONTRACT } from "@/modules/properties/public-catalog";
import type { LocalDatabase } from "./client";
import { mediaObjects, properties, propertyImages } from "./schema";

const HOMEPAGE_PROPERTY_LIMIT = 6;

function publicPropertyPredicate(search?: PublicPropertySearch) {
  const clauses = [
    eq(properties.approvalState, "approved"),
    eq(properties.publicAuthorized, 1),
    eq(properties.publicationState, "published"),
    isNull(properties.deletedAt),
  ];
  if (
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV === "production" ||
    process.env.APP_ENV === "staging"
  ) {
    clauses.push(notLike(properties.publicId, "synthetic-local-%"));
  }
  if (search?.city !== undefined && search.city !== null) {
    clauses.push(eq(properties.cityKey, search.city));
  }
  if (search?.purpose !== undefined && search.purpose !== null) {
    clauses.push(eq(properties.purpose, search.purpose));
  }
  if (search?.propertyType !== undefined && search.propertyType !== null) {
    clauses.push(eq(properties.propertyType, search.propertyType));
  }
  return and(...clauses);
}

async function loadImages(
  database: LocalDatabase,
  propertyPks: readonly number[],
): Promise<Map<number, PublicPropertyImage[]>> {
  const imagesByProperty = new Map<number, PublicPropertyImage[]>();
  if (propertyPks.length === 0) return imagesByProperty;

  const rows = await database
    .select({
      propertyPk: propertyImages.propertyPk,
      publicId: mediaObjects.publicId,
      altText: propertyImages.altText,
    })
    .from(propertyImages)
    .innerJoin(
      mediaObjects,
      and(
        eq(propertyImages.mediaPk, mediaObjects.mediaPk),
        eq(propertyImages.propertyPk, mediaObjects.ownerPropertyPk),
      ),
    )
    .where(
      and(
        inArray(propertyImages.propertyPk, [...propertyPks]),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
        eq(mediaObjects.accessState, "public_eligible"),
        eq(mediaObjects.uploadState, "available"),
        eq(mediaObjects.rightsState, "cleared"),
      ),
    )
    .orderBy(
      asc(propertyImages.propertyPk),
      asc(propertyImages.sortOrder),
      asc(propertyImages.propertyImagePk),
    );

  for (const row of rows) {
    const propertyImagesForRow = imagesByProperty.get(row.propertyPk) ?? [];
    propertyImagesForRow.push({
      publicId: row.publicId,
      altText: row.altText ?? "",
      url: `/api/public/media/${encodeURIComponent(row.publicId)}`,
      isSynthetic: false,
    });
    imagesByProperty.set(row.propertyPk, propertyImagesForRow);
  }
  return imagesByProperty;
}

type SelectedProperty = Readonly<{
  propertyPk: number;
  publicId: string;
  title: string | null;
  purpose: string | null;
  propertyType: string | null;
  cityKey: string | null;
}>;

type SelectedDetail = SelectedProperty &
  Readonly<{ description: string | null }>;

function toCards(
  rows: readonly SelectedProperty[],
  imagesByProperty: ReadonlyMap<number, readonly PublicPropertyImage[]>,
): PublicPropertyCard[] {
  return rows.map((row) => ({
    publicId: row.publicId,
    title: row.title,
    purpose: row.purpose,
    propertyType: row.propertyType,
    cityKey: row.cityKey,
    isSynthetic: isSyntheticProperty(row.publicId),
    images: imagesByProperty.get(row.propertyPk) ?? [],
  }));
}

function toDetails(
  rows: readonly SelectedDetail[],
  imagesByProperty: ReadonlyMap<number, readonly PublicPropertyImage[]>,
): PublicPropertyDetail[] {
  return rows.map((row) => ({
    ...toCards([row], imagesByProperty)[0],
    description: row.description,
  }));
}

function facetValues(rows: readonly { value: string | null }[]): string[] {
  return rows.flatMap((row) => (row.value === null ? [] : [row.value]));
}

function isSyntheticProperty(publicId: string): boolean {
  return publicId.startsWith("synthetic-local-");
}

export async function searchPublicPropertyRows(
  database: LocalDatabase,
  search: PublicPropertySearch,
): Promise<PublicSearchPage> {
  const where = publicPropertyPredicate(search);
  const publicOnly = publicPropertyPredicate();
  const [
    countRows,
    propertyRows,
    cityRows,
    purposeRows,
    propertyTypeRows,
  ] = await Promise.all([
    database.select({ total: count() }).from(properties).where(where),
    database
      .select({
        propertyPk: properties.propertyPk,
        publicId: properties.publicId,
        title: properties.title,
        purpose: properties.purpose,
        propertyType: properties.propertyType,
        cityKey: properties.cityKey,
      })
      .from(properties)
      .where(where)
      .orderBy(asc(properties.publicId))
      .limit(PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize)
      .offset((search.page - 1) * PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize),
    database
      .selectDistinct({ value: properties.cityKey })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.cityKey)),
    database
      .selectDistinct({ value: properties.purpose })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.purpose)),
    database
      .selectDistinct({ value: properties.propertyType })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.propertyType)),
  ]);

  const imagesByProperty = await loadImages(
    database,
    propertyRows.map((row) => row.propertyPk),
  );
  const totalResults = countRows[0]?.total ?? 0;
  return {
    items: toCards(propertyRows, imagesByProperty),
    page: search.page,
    pageSize: PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize,
    totalResults,
    totalPages: Math.ceil(totalResults / PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize),
    filters: {
      cities: facetValues(cityRows),
      purposes: facetValues(purposeRows),
      propertyTypes: facetValues(propertyTypeRows),
    },
  };
}

export async function getPublicHomepagePropertyRows(
  database: LocalDatabase,
): Promise<readonly PublicPropertyCard[]> {
  const propertyRows = await database
    .select({
      propertyPk: properties.propertyPk,
      publicId: properties.publicId,
      title: properties.title,
      purpose: properties.purpose,
      propertyType: properties.propertyType,
      cityKey: properties.cityKey,
    })
    .from(properties)
    .where(publicPropertyPredicate())
    .orderBy(asc(properties.publicId))
    .limit(HOMEPAGE_PROPERTY_LIMIT);
  const imagesByProperty = await loadImages(
    database,
    propertyRows.map((row) => row.propertyPk),
  );
  return toCards(propertyRows, imagesByProperty);
}

export async function getPublicPropertyDetailById(
  database: LocalDatabase,
  publicId: string,
): Promise<PublicPropertyDetail | null> {
  const rows = await database
    .select({
      propertyPk: properties.propertyPk,
      publicId: properties.publicId,
      title: properties.title,
      purpose: properties.purpose,
      propertyType: properties.propertyType,
      cityKey: properties.cityKey,
      description: properties.description,
    })
    .from(properties)
    .where(
      and(
        publicPropertyPredicate(),
        eq(properties.publicId, publicId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const imagesByProperty = await loadImages(database, [row.propertyPk]);
  return toDetails([row], imagesByProperty)[0] ?? null;
}
