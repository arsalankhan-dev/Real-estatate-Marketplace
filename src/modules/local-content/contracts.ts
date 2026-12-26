export const LOCAL_CONTENT_FAMILIES = [
  "project",
  "developer",
  "marketer",
  "agent",
  "agency",
  "editorial",
  "author",
  "location",
  "information",
] as const;

export type LocalContentFamily = (typeof LOCAL_CONTENT_FAMILIES)[number];

export const OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES = [
  "project",
  "developer",
  "agent",
  "agency",
  "location",
  "editorial",
  "author",
  "information",
] as const;

export type OwnerSuppliedLocalContentFamily =
  (typeof OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES)[number];

export const LOCAL_CONTENT_RELATION_TYPES = [
  "related",
  "parent",
  "located_in",
  "authored_by",
  "associated_with",
] as const;

export type LocalContentRelationType =
  (typeof LOCAL_CONTENT_RELATION_TYPES)[number];

export type LocalContentProvenance = "synthetic" | "owner_supplied";
export type LocalContentPublicationState =
  | "draft"
  | "published"
  | "unpublished"
  | "archived";
export type LocalContentVisibilityState = "private" | "public";

export type LocalContentEntrySummary = Readonly<{
  publicId: string;
  family: LocalContentFamily;
  slug: string;
  title: string;
  summary: string;
  provenance: LocalContentProvenance;
  isSynthetic: boolean;
  isIndexable: false;
}>;

export type LocalContentEntryDetail = LocalContentEntrySummary &
  Readonly<{
    body: string;
    relatedEntries: readonly Readonly<{
      relationship: LocalContentRelationType;
      entry: LocalContentEntrySummary;
    }>[];
  }>;

export type LocalContentAdminRelationInput = Readonly<{
  targetPublicId: string;
  relationship: LocalContentRelationType;
}>;

export type OwnerSuppliedLocalContentInput = Readonly<{
  family: OwnerSuppliedLocalContentFamily;
  slug: string;
  title: string;
  summary: string;
  body: string;
  relations: readonly LocalContentAdminRelationInput[];
}>;

export type LocalContentAdminEntry = Readonly<{
  publicId: string;
  family: OwnerSuppliedLocalContentFamily;
  slug: string;
  title: string;
  summary: string;
  body: string;
  provenance: "owner_supplied";
  publicationState: LocalContentPublicationState;
  visibilityState: LocalContentVisibilityState;
  isIndexable: false;
  relations: readonly LocalContentAdminRelationInput[];
}>;

export type LocalContentListQuery = Readonly<{
  family: LocalContentFamily;
  page?: number;
  pageSize?: number;
}>;

export type LocalContentListResult = Readonly<{
  items: readonly LocalContentEntrySummary[];
  page: number;
  pageSize: number;
  totalResults: number;
  totalPages: number;
}>;

export type LocalContentAdminListQuery = Readonly<{
  family?: OwnerSuppliedLocalContentFamily;
  includeArchived?: boolean;
}>;

export type LocalContentLocationChildKind = "area" | "society";

export type LocalContentLocationChildSummary = Readonly<{
  citySlug: string;
  entry: LocalContentEntrySummary;
}>;
