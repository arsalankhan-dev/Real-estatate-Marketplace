import "server-only";

import { getApplicationDatabase } from "@/lib/db/application-database";
import {
  getPublicHomepagePropertyRows,
  getPublicPropertyDetailById,
  searchPublicPropertyRows,
} from "@/lib/db/public-property-repository";

export const PROVISIONAL_PUBLIC_SEARCH_CONTRACT = {
  pageSize: 20,
  maxPage: 1000,
  order: "publicId ASC",
} as const;

export type PublicSearchParams = Readonly<
  Record<string, string | string[] | undefined>
>;

export type PublicPropertySearch = Readonly<{
  page: number;
  city: string | null;
  purpose: string | null;
  propertyType: string | null;
}>;

export type PublicPropertyImage = Readonly<{
  publicId: string;
  altText: string;
  url: string;
  isSynthetic: boolean;
}>;

export type PublicPropertyCard = Readonly<{
  publicId: string;
  title: string | null;
  purpose: string | null;
  propertyType: string | null;
  cityKey: string | null;
  isSynthetic: boolean;
  images: readonly PublicPropertyImage[];
}>;

export type PublicPropertyDetail = PublicPropertyCard &
  Readonly<{ description: string | null }>;

export type PublicSearchPage = Readonly<{
  items: readonly PublicPropertyCard[];
  page: number;
  pageSize: number;
  totalResults: number;
  totalPages: number;
  filters: Readonly<{
    cities: readonly string[];
    purposes: readonly string[];
    propertyTypes: readonly string[];
  }>;
}>;

export type PublicPropertySearchParseResult =
  | Readonly<{ success: true; data: PublicPropertySearch }>
  | Readonly<{ success: false; reason: string }>;

const FILTER_LIMITS = {
  city: 120,
  purpose: 80,
  propertyType: 80,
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
  if (
    normalized.length === 0 ||
    Array.from(normalized).length > FILTER_LIMITS[name] ||
    /[\u0000-\u001f\u007f]/u.test(normalized)
  ) {
    return { success: false };
  }
  return { success: true, value: normalized };
}

export function parsePublicPropertySearchParams(
  raw: PublicSearchParams,
): PublicPropertySearchParseResult {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return invalid("Search parameters must be an object.");
  }

  const allowed = new Set(["page", "city", "purpose", "propertyType"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) return invalid(`Unknown search parameter: ${key}.`);
  }

  const pageInput = raw.page;
  let page = 1;
  if (pageInput !== undefined) {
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
  if (!city.success) return invalid("City must be a single non-empty value of at most 120 characters.");
  const purpose = parseFilter(raw.purpose, "purpose");
  if (!purpose.success) return invalid("Purpose must be a single non-empty value of at most 80 characters.");
  const propertyType = parseFilter(raw.propertyType, "propertyType");
  if (!propertyType.success) {
    return invalid("Property type must be a single non-empty value of at most 80 characters.");
  }

  return {
    success: true,
    data: {
      page,
      city: city.value,
      purpose: purpose.value,
      propertyType: propertyType.value,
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
