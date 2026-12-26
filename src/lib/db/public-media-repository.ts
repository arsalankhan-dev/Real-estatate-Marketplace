import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import type { LocalDatabase } from "./client";
import { mediaObjects, properties, propertyImages } from "./schema";

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export type PublicMediaRecord = Readonly<{
  storageObjectRef: string;
  mimeType: (typeof imageMimeTypes)[number];
  byteSize: number;
  contentSha256: string;
}>;

export async function getEligiblePublicMedia(
  database: LocalDatabase,
  publicId: string,
): Promise<PublicMediaRecord | null> {
  if (publicId.length === 0 || publicId.length > 128) {
    return null;
  }

  const records = await database
    .select({
      storageObjectRef: mediaObjects.storageObjectRef,
      mimeType: mediaObjects.mimeType,
      byteSize: mediaObjects.byteSize,
      contentSha256: mediaObjects.contentSha256,
    })
    .from(mediaObjects)
    .innerJoin(
      propertyImages,
      eq(propertyImages.mediaPk, mediaObjects.mediaPk),
    )
    .innerJoin(
      properties,
      eq(properties.propertyPk, mediaObjects.ownerPropertyPk),
    )
    .where(
      and(
        eq(mediaObjects.publicId, publicId),
        eq(mediaObjects.uploadState, "available"),
        eq(mediaObjects.accessState, "public_eligible"),
        eq(mediaObjects.rightsState, "cleared"),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
        eq(properties.approvalState, "approved"),
        eq(properties.publicAuthorized, 1),
        eq(properties.publicationState, "published"),
        isNull(properties.deletedAt),
      ),
    )
    .limit(1);

  const record = records[0];
  if (!record) {
    return null;
  }

  if (
    !imageMimeTypes.some((mimeType) => mimeType === record.mimeType) ||
    record.byteSize === null ||
    record.byteSize < 1 ||
    record.byteSize > 5 * 1024 * 1024 ||
    record.contentSha256 === null ||
    !/^[0-9a-f]{64}$/.test(record.contentSha256)
  ) {
    throw new Error("Public media metadata failed integrity validation.");
  }

  return {
    storageObjectRef: record.storageObjectRef,
    mimeType: record.mimeType as (typeof imageMimeTypes)[number],
    byteSize: record.byteSize,
    contentSha256: record.contentSha256,
  };
}
