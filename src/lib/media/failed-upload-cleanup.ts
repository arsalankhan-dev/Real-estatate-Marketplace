import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { LocalDatabase } from "@/lib/db/client";
import { mediaObjects } from "@/lib/db/schema";
import type { SanitizedSyntheticImage } from "./local-image-storage";
import { removeLocalImage } from "./local-image-storage";

export async function removeFailedUploadOrRecordCleanup(
  database: LocalDatabase,
  input: Readonly<{
    ownerPropertyPk: number;
    storageObjectRef: string;
    image: SanitizedSyntheticImage;
    occurredAt: string;
  }>,
  removeImage: typeof removeLocalImage = removeLocalImage,
): Promise<"removed" | "pending"> {
  let cleaned = false;
  let cleanupError: unknown;
  try {
    cleaned = await removeImage(input.storageObjectRef);
  } catch (error) {
    cleanupError = error;
  }
  if (cleaned) return "removed";

  try {
    await database.insert(mediaObjects).values({
      publicId: randomUUID(),
      ownerPropertyPk: input.ownerPropertyPk,
      storageObjectRef: input.storageObjectRef,
      uploadState: "removed",
      accessState: "private",
      rightsState: "synthetic",
      cleanupState: "pending",
      byteSize: input.image.bytes.length,
      mimeType: input.image.mimeType,
      widthPx: input.image.widthPx,
      heightPx: input.image.heightPx,
      contentSha256: createHash("sha256")
        .update(input.image.bytes)
        .digest("hex"),
      createdAt: input.occurredAt,
      updatedAt: input.occurredAt,
    });
  } catch (trackingError) {
    throw new AggregateError(
      cleanupError === undefined
        ? [trackingError]
        : [cleanupError, trackingError],
      "Image persistence failed and pending cleanup could not be recorded.",
    );
  }
  return "pending";
}
