import "server-only";

import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateAndSanitizeLocalContentImage,
  type LocalContentImageValidationIssue,
  type LocalContentMediaUploadResult,
} from "@/modules/local-content/media-validation";

const LOCAL_CONTENT_IMAGE_DIRECTORY = resolve(
  process.cwd(),
  ".local",
  "local-content-images",
);

export type LocalContentImageStorageResult =
  | Readonly<{
      success: true;
      storageObjectRef: string;
      image: LocalContentMediaUploadResult;
    }>
  | Readonly<{
      success: false;
      issue: LocalContentImageValidationIssue;
    }>;

const OBJECT_REFERENCE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/u;

function objectPath(storageObjectRef: string): string {
  if (
    typeof storageObjectRef !== "string" ||
    !OBJECT_REFERENCE_PATTERN.test(storageObjectRef)
  ) {
    throw new TypeError("Invalid local-content image reference.");
  }
  return join(LOCAL_CONTENT_IMAGE_DIRECTORY, storageObjectRef);
}

export function createLocalContentStorageObjectRef(
  extension: LocalContentMediaUploadResult["extension"],
): string {
  return `${randomUUID()}.${extension}`;
}

export async function storeSanitizedLocalContentImage(
  storageObjectRef: string,
  image: LocalContentMediaUploadResult,
): Promise<void> {
  if (!storageObjectRef.endsWith(`.${image.extension}`)) {
    throw new TypeError("Local-content image reference does not match its format.");
  }
  await mkdir(LOCAL_CONTENT_IMAGE_DIRECTORY, { recursive: true, mode: 0o700 });
  await writeFile(objectPath(storageObjectRef), image.bytes, {
    flag: "wx",
    mode: 0o600,
  });
}

export async function storeLocalContentImage(input: Readonly<{
  bytes: Uint8Array;
  rightsConfirmed: boolean;
}>): Promise<LocalContentImageStorageResult> {
  const validation = await validateAndSanitizeLocalContentImage(input);
  if (!validation.success) {
    return { success: false, issue: validation.issue };
  }

  const storageObjectRef = createLocalContentStorageObjectRef(
    validation.image.extension,
  );
  await storeSanitizedLocalContentImage(storageObjectRef, validation.image);
  return {
    success: true,
    storageObjectRef,
    image: validation.image,
  };
}

export async function readLocalContentImage(
  storageObjectRef: string,
): Promise<Buffer> {
  const handle = await open(
    objectPath(storageObjectRef),
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0),
  );
  try {
    if (!(await handle.stat()).isFile()) {
      throw new TypeError("Local-content image object is not a regular file.");
    }
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}

export async function removeLocalContentImage(
  storageObjectRef: string,
  removeFile: typeof rm = rm,
): Promise<boolean> {
  try {
    await removeFile(objectPath(storageObjectRef), { force: true });
    return true;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "EACCES" ||
        error.code === "EPERM" ||
        error.code === "EBUSY" ||
        error.code === "EROFS")
    ) {
      return false;
    }
    throw error;
  }
}

export const localContentImageStorage = Object.freeze({
  storeOwnerImage: storeLocalContentImage,
  readObject: readLocalContentImage,
  removeObject: removeLocalContentImage,
});
