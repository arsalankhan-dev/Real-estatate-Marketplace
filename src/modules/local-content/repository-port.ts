import type {
  LocalContentAdminEntry,
  LocalContentAdminListQuery,
  LocalContentEntryDetail,
  LocalContentFamily,
  LocalContentLocationChildKind,
  LocalContentLocationChildSummary,
  LocalContentEntrySummary,
  LocalContentListQuery,
  LocalContentListResult,
  OwnerSuppliedLocalContentInput,
} from "./contracts";
import type { LocalContentLifecycleOperation } from "./lifecycle";

export type LocalContentRepositoryPort = Readonly<{
  list(query: LocalContentListQuery): Promise<LocalContentListResult>;
  getBySlug(
    family: LocalContentFamily,
    slug: string,
  ): Promise<LocalContentEntryDetail | null>;
  listLocationCities(): Promise<readonly LocalContentEntrySummary[]>;
  listLocationChildren(
    kind: LocalContentLocationChildKind,
  ): Promise<readonly LocalContentLocationChildSummary[]>;
  isLocationChild(
    citySlug: string,
    childSlug: string,
    kind: LocalContentLocationChildKind,
  ): Promise<boolean>;
  listAdmin(query?: LocalContentAdminListQuery): Promise<readonly LocalContentAdminEntry[]>;
  getAdminByPublicId(publicId: string): Promise<LocalContentAdminEntry | null>;
  createDraft(
    input: OwnerSuppliedLocalContentInput,
    publicId?: string,
  ): Promise<LocalContentAdminEntry>;
  updateEntry(
    publicId: string,
    input: OwnerSuppliedLocalContentInput,
  ): Promise<LocalContentAdminEntry | null>;
  transitionEntry(
    publicId: string,
    operation: LocalContentLifecycleOperation,
  ): Promise<LocalContentAdminEntry | null>;
  setOwnerMediaEligibility(
    ownerPublicId: string,
    eligible: boolean,
  ): Promise<void>;
}>;

