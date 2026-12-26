import type { LocalContentMediaUploadResult } from "./media-validation";

export type LocalContentPrivateMediaSummary = Readonly<{
  mediaPublicId: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  widthPx: number;
  heightPx: number;
  byteSize: number;
}>;

export type LocalContentImageStoragePort = Readonly<{
  storeOwnerImage(input: Readonly<{
    bytes: Uint8Array;
    rightsConfirmed: boolean;
  }>): Promise<LocalContentMediaUploadResult>;
  readObject(storageObjectRef: string): Promise<Buffer>;
  removeObject(storageObjectRef: string): Promise<boolean>;
}>;

export type LocalContentMediaRepositoryPort = Readonly<{
  createPendingUpload(input: Readonly<{
    publicId?: string;
    ownerPublicId: string;
    storageObjectRef: string;
    rightsConfirmedAt: string;
  }>): Promise<string>;
  markUploadAvailable(input: Readonly<{
    publicId: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    widthPx: number;
    heightPx: number;
    byteSize: number;
    contentSha256: string;
  }>): Promise<boolean>;
  markUploadFailed(input: Readonly<{
    publicId: string;
    cleanupState: "complete" | "pending" | "failed";
  }>): Promise<void>;
  getEligiblePrivateMedia(publicId: string): Promise<Readonly<{
    publicId: string;
    ownerPublicId: string;
    storageObjectRef: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    widthPx: number;
    heightPx: number;
    byteSize: number;
    contentSha256: string;
  }> | null>;
  listEligiblePrivateMediaForOwner(
    ownerPublicId: string,
  ): Promise<readonly LocalContentPrivateMediaSummary[] | null>;
  markRemoved(publicId: string, removedAt: string): Promise<string | null>;
  recordCleanupResult(
    publicId: string,
    cleanupState: "complete" | "failed",
    updatedAt: string,
  ): Promise<void>;
}>;
