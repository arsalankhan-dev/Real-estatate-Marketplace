import "server-only";

import { getApplicationDatabase } from "@/lib/db/application-database";
import {
  getPublicHomepagePropertyRows,
  getPublicPropertyDetailById,
  searchPublicPropertyRows,
} from "@/lib/db/public-property-repository";

export const PROVISIONAL_PUBLIC_SEARCH_CONTRACT = {
  pageSize: 18,
  maxPage: 1000,
  order: "publicId ASC",
} as const;

export type PublicSearchParams = Readonly<
  Record<string, string | string[] | undefined>
>;

export type PublicPropertySort =
  | "default"
  | "price_asc"
  | "price_desc"
  | "area_desc"
  | "newest";

export type PublicPropertySearch = Readonly<{
  page: number;
  city: string | null;
  area: string | null;
  purpose: string | null;
  propertyType: string | null;
  category: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  bedrooms: number | null;
  minAreaSqFt: number | null;
  maxAreaSqFt: number | null;
  sort: PublicPropertySort;
}>;

export type PublicPropertyImage = Readonly<{
  publicId: string;
  altText: string;
  url: string;
  isSynthetic: boolean;
}>;

export type RelatedDirectoryLink = Readonly<{
  publicId: string;
  slug: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  demoPhone?: string | null;
  demoEmail?: string | null;
}>;

export type PublicPropertyCard = Readonly<{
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
  isDemo: boolean;
  isSynthetic: boolean;
  images: readonly PublicPropertyImage[];
}>;

export type PublicPropertyDetail = PublicPropertyCard &
  Readonly<{
    description: string | null;
    demoAddress: string | null;
    availabilityState: string | null;
    features: readonly string[];
    agent: RelatedDirectoryLink | null;
    agency: RelatedDirectoryLink | null;
    project: RelatedDirectoryLink | null;
    location: RelatedDirectoryLink | null;
  }>;

export type PublicSearchPage = Readonly<{
  items: readonly PublicPropertyCard[];
  page: number;
  pageSize: number;
  totalResults: number;
  totalPages: number;
  filters: Readonly<{
    cities: readonly string[];
    areas: readonly string[];
    purposes: readonly string[];
    propertyTypes: readonly string[];
    categories: readonly string[];
    bedrooms: readonly number[];
  }>;
}>;

export type PublicPropertySearchParseResult =
  | Readonly<{ success: true; data: PublicPropertySearch }>
  | Readonly<{ success: false; reason: string }>;

const FILTER_LIMITS = {
  city: 120,
  area: 120,
  purpose: 80,
  propertyType: 80,
  category: 80,
} as const;

function invalid(reason: string): PublicPropertySearchParseResult {
  return { success: false, reason };
}

function parseFilter(
  value: string | string[] | undefined,
  name: keyof typeof FILTER_LIMITS,
): Readonly<{ success: true; value: string | null }> | Readonly<{ success: false }> {
  if (value === undefined) return { success: true, value: null };
  if (Array.isArray(value)) return { success: false };
  const normalized = value.trim();
  if (normalized === "") return { success: true, value: null };
  if (
    Array.from(normalized).length > FILTER_LIMITS[name] ||
    /[\u0000-\u001f\u007f]/u.test(normalized)
  ) {
    return { success: false };
  }
  return { success: true, value: normalized };
}

function parseNonNegativeInt(
  value: string | string[] | undefined,
  max: number,
): Readonly<{ success: true; value: number | null }> | Readonly<{ success: false }> {
  if (value === undefined) return { success: true, value: null };
  if (Array.isArray(value)) return { success: false };
  const trimmed = value.trim();
  if (trimmed === "") return { success: true, value: null };
  if (!/^\d+$/u.test(trimmed)) return { success: false };
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > max) {
    return { success: false };
  }
  return { success: true, value: parsed };
}

const VALID_SORTS = new Set<PublicPropertySort>([
  "default",
  "price_asc",
  "price_desc",
  "area_desc",
  "newest",
]);

export function parsePublicPropertySearchParams(
  raw: PublicSearchParams,
): PublicPropertySearchParseResult {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return invalid("Search parameters must be an object.");
  }

  const allowed = new Set([
    "page",
    "city",
    "area",
    "purpose",
    "propertyType",
    "category",
    "minPrice",
    "maxPrice",
    "bedrooms",
    "minAreaSqFt",
    "maxAreaSqFt",
    "sort",
  ]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) return invalid(`Unknown search parameter: ${key}.`);
  }

  const pageInput = raw.page;
  let page = 1;
  if (pageInput !== undefined && pageInput !== "") {
    if (
      typeof pageInput !== "string" ||
      !/^[1-9]\d*$/u.test(pageInput) ||
      !Number.isSafeInteger(Number(pageInput)) ||
      Number(pageInput) > PROVISIONAL_PUBLIC_SEARCH_CONTRACT.maxPage
    ) {
      return invalid("Page must be an integer from 1 to 1000.");
    }
    page = Number(pageInput);
  }

  const city = parseFilter(raw.city, "city");
  if (!city.success) return invalid("City must be at most 120 characters.");
  const area = parseFilter(raw.area, "area");
  if (!area.success) return invalid("Area must be at most 120 characters.");
  const purpose = parseFilter(raw.purpose, "purpose");
  if (!purpose.success) return invalid("Purpose must be at most 80 characters.");
  const propertyType = parseFilter(raw.propertyType, "propertyType");
  if (!propertyType.success) return invalid("Property type must be at most 80 characters.");
  const category = parseFilter(raw.category, "category");
  if (!category.success) return invalid("Category must be at most 80 characters.");

  const minPrice = parseNonNegativeInt(raw.minPrice, 10_000_000_000);
  if (!minPrice.success) return invalid("Minimum price must be a non-negative integer.");
  const maxPrice = parseNonNegativeInt(raw.maxPrice, 10_000_000_000);
  if (!maxPrice.success) return invalid("Maximum price must be a non-negative integer.");
  const bedrooms = parseNonNegativeInt(raw.bedrooms, 20);
  if (!bedrooms.success) return invalid("Bedrooms must be an integer from 0 to 20.");
  const minAreaSqFt = parseNonNegativeInt(raw.minAreaSqFt, 10_000_000);
  if (!minAreaSqFt.success) return invalid("Minimum area must be a non-negative integer.");
  const maxAreaSqFt = parseNonNegativeInt(raw.maxAreaSqFt, 10_000_000);
  if (!maxAreaSqFt.success) return invalid("Maximum area must be a non-negative integer.");

  let sort: PublicPropertySort = "default";
  if (raw.sort !== undefined && raw.sort !== "") {
    if (typeof raw.sort !== "string" || !VALID_SORTS.has(raw.sort as PublicPropertySort)) {
      return invalid("Sort option is invalid.");
    }
    sort = raw.sort as PublicPropertySort;
  }

  return {
    success: true,
    data: {
      page,
      city: city.value,
      area: area.value,
      purpose: purpose.value,
      propertyType: propertyType.value,
      category: category.value,
      minPrice: minPrice.value,
      maxPrice: maxPrice.value,
      bedrooms: bedrooms.value,
      minAreaSqFt: minAreaSqFt.value,
      maxAreaSqFt: maxAreaSqFt.value,
      sort,
    },
  };
}

export async function getHomepageProperties(): Promise<
  readonly PublicPropertyCard[]
> {
  const database = await getApplicationDatabase();
  return getPublicHomepagePropertyRows(database);
}

export async function searchPublicProperties(
  search: PublicPropertySearch,
): Promise<PublicSearchPage> {
  const database = await getApplicationDatabase();
  return searchPublicPropertyRows(database, search);
}

export async function getPublicPropertyById(
  publicId: string,
): Promise<PublicPropertyDetail | null> {
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 200 ||
    publicId.trim() !== publicId ||
    /[\u0000-\u001f\u007f]/u.test(publicId)
  ) {
    return null;
  }
  const database = await getApplicationDatabase();
  return getPublicPropertyDetailById(database, publicId);
}
