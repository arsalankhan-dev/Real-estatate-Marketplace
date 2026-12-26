import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import type { LocalContentMediaRepositoryPort } from "@/modules/local-content/media-port";
import type { LocalContentPrivateMediaSummary } from "@/modules/local-content/media-port";
import type { LocalDatabase } from "./client";
import {
  adminAuditEvents,
  localContentEntries,
  localContentMedia,
} from "./schema";

function validateMediaPublicId(publicId: string): void {
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 100 ||
    publicId !== publicId.trim() ||
    publicId.includes("\u0000")
  ) {
    throw new TypeError("Local-content media identifier is invalid.");
  }
}

function validateOwnerPublicId(ownerPublicId: string): void {
  if (
    typeof ownerPublicId !== "string" ||
    ownerPublicId.length === 0 ||
    ownerPublicId.length > 100 ||
    ownerPublicId !== ownerPublicId.trim() ||
    ownerPublicId.includes("\u0000")
  ) {
    throw new TypeError("Local-content owner identifier is invalid.");
  }
}

function validateStorageRef(storageObjectRef: string): void {
  if (
    typeof storageObjectRef !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/u.test(
      storageObjectRef,
    )
  ) {
    throw new TypeError("Local-content storage reference is invalid.");
  }
}

function validateTimestamp(timestamp: string): void {
  if (
    typeof timestamp !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(timestamp) ||
    !Number.isFinite(Date.parse(timestamp))
  ) {
    throw new TypeError("Local-content media timestamp is invalid.");
  }
}

function validateImageMetadata(input: Readonly<{
  mimeType: string;
  widthPx: number;
  heightPx: number;
  byteSize: number;
  contentSha256: string;
}>): asserts input is Readonly<{
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  widthPx: number;
  heightPx: number;
  byteSize: number;
  contentSha256: string;
}> {
  if (
    (input.mimeType !== "image/jpeg" &&
      input.mimeType !== "image/png" &&
      input.mimeType !== "image/webp") ||
    !Number.isSafeInteger(input.widthPx) ||
    input.widthPx < 1 ||
    input.widthPx > 1600 ||
    !Number.isSafeInteger(input.heightPx) ||
    input.heightPx < 1 ||
    input.heightPx > 1600 ||
    !Number.isSafeInteger(input.byteSize) ||
    input.byteSize < 1 ||
    input.byteSize > 5 * 1024 * 1024 ||
    !/^[0-9a-f]{64}$/u.test(input.contentSha256)
  ) {
    throw new TypeError("Local-content media metadata is invalid.");
  }
}

export function createLocalContentMediaRepository(
  database: LocalDatabase,
): LocalContentMediaRepositoryPort {
  return {
    async createPendingUpload(input): Promise<string> {
      if (input.publicId !== undefined) validateMediaPublicId(input.publicId);
      validateStorageRef(input.storageObjectRef);
      validateMediaPublicId(input.ownerPublicId);
      validateTimestamp(input.rightsConfirmedAt);
      const ownerRows = await database
        .select({
          entryPk: localContentEntries.entryPk,
        })
        .from(localContentEntries)
        .where(
          and(
            eq(localContentEntries.publicId, input.ownerPublicId),
            eq(localContentEntries.provenance, "owner_supplied"),
            inArray(localContentEntries.publicationState, [
              "draft",
              "published",
              "unpublished",
            ]),
          ),
        )
        .limit(1);
      const ownerEntryPk = ownerRows[0]?.entryPk;
      if (ownerEntryPk === undefined) {
        throw new TypeError("Local-content images require an unarchived owner entry.");
      }

      const publicId = input.publicId ?? randomUUID();
      const now = new Date().toISOString();
      await database.insert(localContentMedia).values({
        publicId,
        ownerEntryPk,
        storageObjectRef: input.storageObjectRef,
        uploadState: "pending",
        rightsConfirmationState: "confirmed",
        rightsConfirmedAt: input.rightsConfirmedAt,
        accessState: "private",
        publicPreviewEligible: 0,
        lifecycleState: "active",
        cleanupState: "not_required",
        createdAt: now,
        updatedAt: now,
      });
      return publicId;
    },

    async markUploadAvailable(input): Promise<boolean> {
      validateMediaPublicId(input.publicId);
      validateImageMetadata(input);
      const now = new Date().toISOString();
      return database.transaction(async (transaction) => {
        const rows = await transaction
          .select({
            mediaPk: localContentMedia.mediaPk,
            ownerPublicId: localContentEntries.publicId,
            ownerPublicationState: localContentEntries.publicationState,
            ownerVisibilityState: localContentEntries.visibilityState,
          })
          .from(localContentMedia)
          .innerJoin(
            localContentEntries,
            eq(localContentMedia.ownerEntryPk, localContentEntries.entryPk),
          )
          .where(
            and(
              eq(localContentMedia.publicId, input.publicId),
              eq(localContentMedia.uploadState, "pending"),
              eq(localContentMedia.lifecycleState, "active"),
              eq(localContentEntries.provenance, "owner_supplied"),
            ),
          )
          .limit(1);
        const media = rows[0];
        if (!media) return false;
        const eligible =
          media.ownerPublicationState === "published" &&
          media.ownerVisibilityState === "public";
        await transaction
          .update(localContentMedia)
          .set({
            uploadState: "available",
            mimeType: input.mimeType,
            widthPx: input.widthPx,
            heightPx: input.heightPx,
            byteSize: input.byteSize,
            contentSha256: input.contentSha256,
            accessState: eligible ? "public_eligible" : "private",
            publicPreviewEligible: eligible ? 1 : 0,
            updatedAt: now,
          })
          .where(eq(localContentMedia.mediaPk, media.mediaPk));
        await transaction.insert(adminAuditEvents).values({
          actorId: "local-admin",
          action: "media.upload",
          targetType: "media",
          targetId: input.publicId,
          outcome: "success",
          occurredAt: now,
        });
        return true;
      });
    },

    async markUploadFailed(input): Promise<void> {
      validateMediaPublicId(input.publicId);
      if (
        input.cleanupState !== "complete" &&
        input.cleanupState !== "pending" &&
        input.cleanupState !== "failed"
      ) {
        throw new TypeError("Local-content cleanup state is invalid.");
      }
      await database
        .update(localContentMedia)
        .set({
          uploadState: "failed",
          accessState: "private",
          publicPreviewEligible: 0,
          cleanupState: input.cleanupState,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(localContentMedia.publicId, input.publicId),
            eq(localContentMedia.lifecycleState, "active"),
          ),
        );
    },

    async getEligiblePrivateMedia(publicId) {
      validateMediaPublicId(publicId);
      const rows = await database
        .select({
          publicId: localContentMedia.publicId,
          ownerPublicId: localContentEntries.publicId,
          storageObjectRef: localContentMedia.storageObjectRef,
          mimeType: localContentMedia.mimeType,
          widthPx: localContentMedia.widthPx,
          heightPx: localContentMedia.heightPx,
          byteSize: localContentMedia.byteSize,
          contentSha256: localContentMedia.contentSha256,
        })
        .from(localContentMedia)
        .innerJoin(
          localContentEntries,
          eq(localContentMedia.ownerEntryPk, localContentEntries.entryPk),
        )
        .where(
          and(
            eq(localContentMedia.publicId, publicId),
            eq(localContentMedia.uploadState, "available"),
            eq(localContentMedia.rightsConfirmationState, "confirmed"),
            eq(localContentMedia.lifecycleState, "active"),
            eq(localContentMedia.accessState, "private"),
            eq(localContentEntries.provenance, "owner_supplied"),
          ),
        )
        .limit(1);
      const row = rows[0];
      if (
        !row ||
        (row.mimeType !== "image/jpeg" &&
          row.mimeType !== "image/png" &&
          row.mimeType !== "image/webp") ||
        row.widthPx === null ||
        row.heightPx === null ||
        row.byteSize === null ||
        row.contentSha256 === null
      ) {
        return null;
      }
      return {
        ...row,
        mimeType: row.mimeType,
        widthPx: row.widthPx,
        heightPx: row.heightPx,
        byteSize: row.byteSize,
        contentSha256: row.contentSha256,
      };
    },

    async listEligiblePrivateMediaForOwner(
      ownerPublicId,
    ): Promise<readonly LocalContentPrivateMediaSummary[] | null> {
      validateOwnerPublicId(ownerPublicId);
      const rows = await database
        .select({
          ownerEntryPk: localContentEntries.entryPk,
          mediaPublicId: localContentMedia.publicId,
          mimeType: localContentMedia.mimeType,
          widthPx: localContentMedia.widthPx,
          heightPx: localContentMedia.heightPx,
          byteSize: localContentMedia.byteSize,
        })
        .from(localContentEntries)
        .leftJoin(
          localContentMedia,
          and(
            eq(localContentMedia.ownerEntryPk, localContentEntries.entryPk),
            eq(localContentMedia.uploadState, "available"),
            eq(localContentMedia.rightsConfirmationState, "confirmed"),
            isNotNull(localContentMedia.rightsConfirmedAt),
            eq(localContentMedia.lifecycleState, "active"),
            eq(localContentMedia.accessState, "private"),
            inArray(localContentMedia.mimeType, [
              "image/jpeg",
              "image/png",
              "image/webp",
            ]),
            isNotNull(localContentMedia.widthPx),
            isNotNull(localContentMedia.heightPx),
            isNotNull(localContentMedia.byteSize),
          ),
        )
        .where(
          and(
            eq(localContentEntries.publicId, ownerPublicId),
            eq(localContentEntries.provenance, "owner_supplied"),
            eq(localContentEntries.syntheticData, 0),
            ne(localContentEntries.publicationState, "archived"),
          ),
        )
        .orderBy(asc(localContentMedia.mediaPk));

      if (rows.length === 0) return null;
      const summaries: LocalContentPrivateMediaSummary[] = [];
      for (const row of rows) {
        if (
          row.mediaPublicId === null ||
          (row.mimeType !== "image/jpeg" &&
            row.mimeType !== "image/png" &&
            row.mimeType !== "image/webp") ||
          row.widthPx === null ||
          row.heightPx === null ||
          row.byteSize === null
        ) {
          continue;
        }
        summaries.push({
          mediaPublicId: row.mediaPublicId,
          mimeType: row.mimeType,
          widthPx: row.widthPx,
          heightPx: row.heightPx,
          byteSize: row.byteSize,
        });
      }
      return summaries;
    },

    async markRemoved(publicId, removedAt): Promise<string | null> {
      validateMediaPublicId(publicId);
      validateTimestamp(removedAt);
      return database.transaction(async (transaction) => {
        const mediaRows = await transaction
          .select({
            mediaPk: localContentMedia.mediaPk,
            storageObjectRef: localContentMedia.storageObjectRef,
          })
          .from(localContentMedia)
          .innerJoin(
            localContentEntries,
            eq(localContentMedia.ownerEntryPk, localContentEntries.entryPk),
          )
          .where(
            and(
              eq(localContentMedia.publicId, publicId),
              eq(localContentMedia.lifecycleState, "active"),
              eq(localContentEntries.provenance, "owner_supplied"),
            ),
          )
          .limit(1);
        const mediaPk = mediaRows[0]?.mediaPk;
        if (mediaPk === undefined) return null;
        await transaction
          .update(localContentMedia)
          .set({
            lifecycleState: "removed",
            removedAt,
            uploadState: "removed",
            accessState: "private",
            publicPreviewEligible: 0,
            cleanupState: "pending",
            updatedAt: removedAt,
          })
          .where(eq(localContentMedia.mediaPk, mediaPk));
        await transaction.insert(adminAuditEvents).values({
          actorId: "local-admin",
          action: "media.remove",
          targetType: "media",
          targetId: publicId,
          outcome: "success",
          occurredAt: removedAt,
        });
        return mediaRows[0]?.storageObjectRef ?? null;
      });
    },

    async recordCleanupResult(publicId, cleanupState, updatedAt): Promise<void> {
      validateMediaPublicId(publicId);
      validateTimestamp(updatedAt);
      if (cleanupState !== "complete" && cleanupState !== "failed") {
        throw new TypeError("Local-content cleanup state is invalid.");
      }
      await database
        .update(localContentMedia)
        .set({ cleanupState, updatedAt })
        .where(
          and(
            eq(localContentMedia.publicId, publicId),
            eq(localContentMedia.lifecycleState, "removed"),
            isNotNull(localContentMedia.removedAt),
          ),
        );
    },
  };
}
