import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  notLike,
  or,
} from "drizzle-orm";
import type {
  PublicPropertyCard,
  PublicPropertyDetail,
  PublicPropertyImage,
  PublicPropertySearch,
  PublicSearchPage,
  RelatedDirectoryLink,
} from "@/modules/properties/public-catalog";
import { PROVISIONAL_PUBLIC_SEARCH_CONTRACT } from "@/modules/properties/public-catalog";
import {
  parseJsonRecord,
  parseJsonStringArray,
} from "@/modules/properties/formatting";
import type { LocalDatabase } from "./client";
import {
  localContentEntries,
  mediaObjects,
  properties,
  propertyImages,
} from "./schema";

const HOMEPAGE_PROPERTY_LIMIT = 12;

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
  if (search?.city) {
    clauses.push(
      or(eq(properties.cityKey, search.city), eq(properties.areaKey, search.city))!,
    );
  }
  if (search?.area) {
    clauses.push(eq(properties.areaKey, search.area));
  }
  if (search?.purpose) {
    clauses.push(eq(properties.purpose, search.purpose));
  }
  if (search?.propertyType) {
    clauses.push(eq(properties.propertyType, search.propertyType));
  }
  if (search?.category) {
    clauses.push(eq(properties.category, search.category));
  }
  if (search?.minPrice !== null && search?.minPrice !== undefined) {
    clauses.push(gte(properties.pricePkr, search.minPrice));
  }
  if (search?.maxPrice !== null && search?.maxPrice !== undefined) {
    clauses.push(lte(properties.pricePkr, search.maxPrice));
  }
  if (search?.bedrooms !== null && search?.bedrooms !== undefined) {
    clauses.push(gte(properties.bedrooms, search.bedrooms));
  }
  if (search?.minAreaSqFt !== null && search?.minAreaSqFt !== undefined) {
    clauses.push(gte(properties.areaSqFt, search.minAreaSqFt));
  }
  if (search?.maxAreaSqFt !== null && search?.maxAreaSqFt !== undefined) {
    clauses.push(lte(properties.areaSqFt, search.maxAreaSqFt));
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

const cardSelection = {
  propertyPk: properties.propertyPk,
  publicId: properties.publicId,
  title: properties.title,
  purpose: properties.purpose,
  propertyType: properties.propertyType,
  category: properties.category,
  cityKey: properties.cityKey,
  areaKey: properties.areaKey,
  pricePkr: properties.pricePkr,
  areaSize: properties.areaSize,
  areaUnit: properties.areaUnit,
  areaSqFt: properties.areaSqFt,
  bedrooms: properties.bedrooms,
  bathrooms: properties.bathrooms,
  isDemo: properties.isDemo,
};

type SelectedProperty = {
  propertyPk: number;
  publicId: string;
  title: string | null;
  purpose: string | null;
  propertyType: string | null;
  category: string | null;
  cityKey: string | null;
  areaKey: string | null;
  pricePkr: number | null;
  areaSize: string | null;
  areaUnit: string | null;
  areaSqFt: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  isDemo: number;
};

type SelectedDetail = SelectedProperty & {
  description: string | null;
  demoAddress: string | null;
  availabilityState: string | null;
  featuresJson: string | null;
  agentEntryPk: number | null;
  agencyEntryPk: number | null;
  projectEntryPk: number | null;
  locationEntryPk: number | null;
};

function isSyntheticProperty(publicId: string): boolean {
  return publicId.startsWith("synthetic-local-");
}

function toCards(
  rows: readonly SelectedProperty[],
  imagesByProperty: ReadonlyMap<number, readonly PublicPropertyImage[]>,
): PublicPropertyCard[] {
  return rows.map((row) => ({
    publicId: row.publicId,
    title: row.title,
    purpose: row.purpose,
    propertyType: row.propertyType,
    category: row.category,
    cityKey: row.cityKey,
    areaKey: row.areaKey,
    pricePkr: row.pricePkr,
    areaSize: row.areaSize,
    areaUnit: row.areaUnit,
    areaSqFt: row.areaSqFt,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    isDemo: row.isDemo === 1 || row.publicId.startsWith("demo-"),
    isSynthetic: isSyntheticProperty(row.publicId),
    images: imagesByProperty.get(row.propertyPk) ?? [],
  }));
}

async function loadDirectoryLinks(
  database: LocalDatabase,
  pks: number[],
): Promise<Map<number, RelatedDirectoryLink>> {
  const uniquePks = Array.from(new Set(pks));
  const map = new Map<number, RelatedDirectoryLink>();
  if (uniquePks.length === 0) return map;

  const rows = await database
    .select({
      entryPk: localContentEntries.entryPk,
      publicId: localContentEntries.publicId,
      slug: localContentEntries.slug,
      title: localContentEntries.title,
      summary: localContentEntries.summary,
      metadataJson: localContentEntries.metadataJson,
    })
    .from(localContentEntries)
    .where(
      and(
        inArray(localContentEntries.entryPk, uniquePks),
        eq(localContentEntries.publicationState, "published"),
        eq(localContentEntries.visibilityState, "public"),
      ),
    );

  for (const r of rows) {
    const meta = parseJsonRecord(r.metadataJson);
    const imageUrl =
      typeof meta.portraitImage === "string"
        ? meta.portraitImage
        : typeof meta.coverImage === "string"
          ? meta.coverImage
          : null;
    const subtitle =
      typeof meta.designation === "string"
        ? meta.designation
        : typeof meta.city === "string"
          ? meta.city
          : r.summary;
    map.set(r.entryPk, {
      publicId: r.publicId,
      slug: r.slug,
      title: r.title,
      subtitle,
      imageUrl,
      demoPhone: typeof meta.demoPhone === "string" ? meta.demoPhone : null,
      demoEmail: typeof meta.demoEmail === "string" ? meta.demoEmail : null,
    });
  }
  return map;
}

function facetValues(rows: readonly { value: string | null }[]): string[] {
  return rows.flatMap((row) =>
    row.value === null || row.value.trim() === "" ? [] : [row.value],
  );
}

function sortOrderBy(sort: PublicPropertySearch["sort"]) {
  if (sort === "price_asc") return [asc(properties.pricePkr), asc(properties.publicId)];
  if (sort === "price_desc") return [desc(properties.pricePkr), asc(properties.publicId)];
  if (sort === "area_desc") return [desc(properties.areaSqFt), asc(properties.publicId)];
  if (sort === "newest") return [desc(properties.publishedAt), asc(properties.publicId)];
  return [asc(properties.publicId)];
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
    areaRows,
    purposeRows,
    propertyTypeRows,
    categoryRows,
    bedroomRows,
  ] = await Promise.all([
    database.select({ total: count() }).from(properties).where(where),
    database
      .select(cardSelection)
      .from(properties)
      .where(where)
      .orderBy(...sortOrderBy(search.sort))
      .limit(PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize)
      .offset((search.page - 1) * PROVISIONAL_PUBLIC_SEARCH_CONTRACT.pageSize),
    database
      .selectDistinct({ value: properties.cityKey })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.cityKey)),
    database
      .selectDistinct({ value: properties.areaKey })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.areaKey)),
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
    database
      .selectDistinct({ value: properties.category })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.category)),
    database
      .selectDistinct({ value: properties.bedrooms })
      .from(properties)
      .where(publicOnly)
      .orderBy(asc(properties.bedrooms)),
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
      areas: facetValues(areaRows),
      purposes: facetValues(purposeRows),
      propertyTypes: facetValues(propertyTypeRows),
      categories: facetValues(categoryRows),
      bedrooms: bedroomRows
        .map((r) => r.value)
        .filter((v): v is number => v !== null && v > 0),
    },
  };
}

export async function getPublicHomepagePropertyRows(
  database: LocalDatabase,
): Promise<readonly PublicPropertyCard[]> {
  const propertyRows = await database
    .select(cardSelection)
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

export async function getPublicHomepageShowcase(database: LocalDatabase): Promise<{
  featuredSale: readonly PublicPropertyCard[];
  rentals: readonly PublicPropertyCard[];
  categoryCounts: Record<string, number>;
}> {
  const [saleRows, rentRows, typeCountRows] = await Promise.all([
    database
      .select(cardSelection)
      .from(properties)
      .where(and(publicPropertyPredicate(), eq(properties.purpose, "For Sale")))
      .orderBy(asc(properties.publicId))
      .limit(6),
    database
      .select(cardSelection)
      .from(properties)
      .where(and(publicPropertyPredicate(), eq(properties.purpose, "For Rent")))
      .orderBy(asc(properties.publicId))
      .limit(6),
    database
      .select({
        propertyType: properties.propertyType,
        total: count(),
      })
      .from(properties)
      .where(publicPropertyPredicate())
      .groupBy(properties.propertyType),
  ]);

  const allPks = [...saleRows, ...rentRows].map((r) => r.propertyPk);
  const imagesByProperty = await loadImages(database, allPks);
  const categoryCounts: Record<string, number> = {};
  for (const row of typeCountRows) {
    if (row.propertyType) {
      categoryCounts[row.propertyType] = row.total;
    }
  }

  return {
    featuredSale: toCards(saleRows, imagesByProperty),
    rentals: toCards(rentRows, imagesByProperty),
    categoryCounts,
  };
}

export async function getPublicPropertyDetailById(
  database: LocalDatabase,
  publicId: string,
): Promise<PublicPropertyDetail | null> {
  const rows = await database
    .select({
      ...cardSelection,
      description: properties.description,
      demoAddress: properties.demoAddress,
      availabilityState: properties.availabilityState,
      featuresJson: properties.featuresJson,
      agentEntryPk: properties.agentEntryPk,
      agencyEntryPk: properties.agencyEntryPk,
      projectEntryPk: properties.projectEntryPk,
      locationEntryPk: properties.locationEntryPk,
    })
    .from(properties)
    .where(and(publicPropertyPredicate(), eq(properties.publicId, publicId)))
    .limit(1);

  const row = rows[0] as SelectedDetail | undefined;
  if (!row) return null;

  const linkPks = [
    row.agentEntryPk,
    row.agencyEntryPk,
    row.projectEntryPk,
    row.locationEntryPk,
  ].filter((pk): pk is number => pk !== null);

  const [imagesByProperty, links] = await Promise.all([
    loadImages(database, [row.propertyPk]),
    loadDirectoryLinks(database, linkPks),
  ]);

  const card = toCards([row], imagesByProperty)[0]!;
  return {
    ...card,
    description: row.description,
    demoAddress: row.demoAddress,
    availabilityState: row.availabilityState,
    features: parseJsonStringArray(row.featuresJson),
    agent: row.agentEntryPk ? (links.get(row.agentEntryPk) ?? null) : null,
    agency: row.agencyEntryPk ? (links.get(row.agencyEntryPk) ?? null) : null,
    project: row.projectEntryPk ? (links.get(row.projectEntryPk) ?? null) : null,
    location: row.locationEntryPk ? (links.get(row.locationEntryPk) ?? null) : null,
  };
}

export async function getPropertiesByForeignKey(
  database: LocalDatabase,
  column: "agentEntryPk" | "agencyEntryPk" | "projectEntryPk" | "locationEntryPk",
  entryPk: number,
  limit = 24,
): Promise<readonly PublicPropertyCard[]> {
  const rows = await database
    .select(cardSelection)
    .from(properties)
    .where(and(publicPropertyPredicate(), eq(properties[column], entryPk)))
    .orderBy(asc(properties.publicId))
    .limit(limit);
  const imagesByProperty = await loadImages(
    database,
    rows.map((r) => r.propertyPk),
  );
  return toCards(rows, imagesByProperty);
}
