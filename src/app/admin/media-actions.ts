"use server";

import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";
import { getApplicationDatabase } from "@/lib/db/application-database";
import {
  mediaObjects,
  properties,
  propertyImages,
  adminAuditEvents,
} from "@/lib/db/schema";
import {
  createLocalImageReference,
  inspectPropertyImage,
  inspectSyntheticImage,
  removeLocalImage,
  writeLocalImage,
} from "@/lib/media/local-image-storage";
import { removeFailedUploadOrRecordCleanup } from "@/lib/media/failed-upload-cleanup";

async function getActiveProperty(
  publicId: string,
): Promise<Readonly<{ propertyPk: number; published: boolean }> | undefined> {
  await requireAdminCapability("media:write");
  const database = await getApplicationDatabase();
  const rows = await database
    .select({
      propertyPk: properties.propertyPk,
      publicationState: properties.publicationState,
    })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const property = rows[0];
  return property
    ? {
        propertyPk: property.propertyPk,
        published: property.publicationState === "published",
      }
    : undefined;
}

function editPath(publicId: string, error: string): string {
  return `/admin/properties/${encodeURIComponent(publicId)}/edit?error=${error}`;
}

export async function uploadPropertyImageAction(
  publicId: string,
  formData: FormData,
): Promise<never> {
  const property = await getActiveProperty(publicId);
  if (!property) {
    redirect("/admin?error=not-found");
  }
  const propertyPk = property.propertyPk;

  const rawFiles = formData.getAll("image");
  const files = rawFiles.filter(
    (entry): entry is File => entry !== null && typeof entry !== "string" && entry.size > 0,
  );
  if (files.length === 0) {
    redirect(editPath(publicId, "image-required"));
  }
  const rightsConfirmed = formData.get("rightsConfirmed") === "on";
  const database = await getApplicationDatabase();
  const replacementId = formData.get("replaceImagePk");
  let replacement:
    | Readonly<{
        propertyImagePk: number;
        mediaPk: number;
        imageSlotId: string;
        versionNo: number;
        sortOrder: number;
        storageObjectRef: string;
      }>
    | undefined;
  if (typeof replacementId === "string" && replacementId !== "") {
    const parsedId = Number(replacementId);
    if (!Number.isSafeInteger(parsedId) || parsedId < 1) {
      redirect(editPath(publicId, "image-invalid"));
    }
    const existing = await database
      .select({
        propertyImagePk: propertyImages.propertyImagePk,
        mediaPk: propertyImages.mediaPk,
        imageSlotId: propertyImages.imageSlotId,
        versionNo: propertyImages.versionNo,
        sortOrder: propertyImages.sortOrder,
        storageObjectRef: mediaObjects.storageObjectRef,
      })
      .from(propertyImages)
      .innerJoin(mediaObjects, eq(propertyImages.mediaPk, mediaObjects.mediaPk))
      .where(
        and(
          eq(propertyImages.propertyImagePk, parsedId),
          eq(propertyImages.propertyPk, propertyPk),
          eq(propertyImages.associationState, "active"),
          eq(propertyImages.isCurrent, 1),
        ),
      )
      .limit(1);
    replacement = existing[0];
    if (!replacement) {
      redirect(editPath(publicId, "image-not-found"));
    }
  }

  const existingActiveImages = await database
    .select({ sortOrder: propertyImages.sortOrder })
    .from(propertyImages)
    .where(
      and(
        eq(propertyImages.propertyPk, propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
      ),
    );
  const maxSortOrder = existingActiveImages.reduce(
    (max, item) => Math.max(max, item.sortOrder),
    -1,
  );

  const filesToProcess = replacement ? files.slice(0, 1) : files.slice(0, 10);
  const altTextInput = formData.get("altText");
  const customAltText =
    typeof altTextInput === "string" && altTextInput.trim().length > 0
      ? altTextInput.trim().slice(0, 160)
      : null;

  for (let idx = 0; idx < filesToProcess.length; idx++) {
    const file = filesToProcess[idx]!;
    if (file.size > 5 * 1024 * 1024) {
      redirect(editPath(publicId, "image-too-large"));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const clearedImage = rightsConfirmed
      ? await inspectPropertyImage(bytes, { rightsConfirmed: true })
      : null;
    const syntheticImage = clearedImage ? null : await inspectSyntheticImage(bytes);
    const supportedImage = clearedImage ?? syntheticImage;
    if (!supportedImage) {
      redirect(editPath(publicId, rightsConfirmed ? "image-type" : "image-rights"));
    }
    const isRightsCleared = clearedImage !== null;

    const storageObjectRef = createLocalImageReference(supportedImage.extension);
    await writeLocalImage(storageObjectRef, supportedImage);
    const now = new Date().toISOString();
    try {
      await database.transaction(async (transaction) => {
        if (replacement) {
          await transaction
            .update(propertyImages)
            .set({
              associationState: "superseded",
              isCurrent: 0,
              updatedAt: now,
            })
            .where(eq(propertyImages.propertyImagePk, replacement.propertyImagePk));
          await transaction
            .update(mediaObjects)
            .set({
              uploadState: "removed",
              accessState: "private",
              cleanupState: "pending",
              updatedAt: now,
            })
            .where(eq(mediaObjects.mediaPk, replacement.mediaPk));
        }

        const insertedMedia = await transaction
          .insert(mediaObjects)
          .values({
            publicId: randomUUID(),
            ownerPropertyPk: propertyPk,
            storageObjectRef,
            uploadState: "available",
            accessState: isRightsCleared ? "public_eligible" : "private",
            rightsState: isRightsCleared ? "cleared" : "synthetic",
            cleanupState: "not_required",
            byteSize: supportedImage.bytes.length,
            mimeType: supportedImage.mimeType,
            widthPx: supportedImage.widthPx,
            heightPx: supportedImage.heightPx,
            contentSha256: createHash("sha256").update(supportedImage.bytes).digest("hex"),
            createdAt: now,
            updatedAt: now,
          })
          .returning({ mediaPk: mediaObjects.mediaPk });
        const mediaPk = insertedMedia[0]?.mediaPk;
        if (mediaPk === undefined) {
          throw new Error("Local media record was not created.");
        }

        await transaction.insert(propertyImages).values({
          propertyPk,
          mediaPk,
          imageSlotId: replacement?.imageSlotId ?? `image-${randomUUID()}`,
          versionNo: replacement ? replacement.versionNo + 1 : 1,
          associationState: "active",
          isCurrent: 1,
          altText: customAltText,
          sortOrder: replacement ? replacement.sortOrder : maxSortOrder + 1 + idx,
          createdAt: now,
          updatedAt: now,
        });
        await transaction.insert(adminAuditEvents).values({
          actorId: "local-admin",
          action: replacement ? "media.replace" : "media.upload",
          targetType: "media",
          targetId: publicId,
          outcome: "success",
          occurredAt: now,
        });
      });
    } catch (error) {
      await removeFailedUploadOrRecordCleanup(database, {
        ownerPropertyPk: propertyPk,
        storageObjectRef,
        image: supportedImage,
        occurredAt: now,
      });
      throw error;
    }
    if (replacement) {
      const removed = await removeLocalImage(replacement.storageObjectRef);
      await database
        .update(mediaObjects)
        .set({
          cleanupState: removed ? "complete" : "pending",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(mediaObjects.mediaPk, replacement.mediaPk));
    }
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect(`/admin/properties/${encodeURIComponent(publicId)}/edit?notice=image-added`);
}

export async function setCoverPropertyImageAction(
  publicId: string,
  propertyImagePk: number,
  _formData: FormData,
): Promise<never> {
  void _formData;
  const property = await getActiveProperty(publicId);
  if (!property) redirect("/admin?error=not-found");
  if (!Number.isSafeInteger(propertyImagePk) || propertyImagePk < 1) {
    redirect(editPath(publicId, "image-invalid"));
  }

  const database = await getApplicationDatabase();
  const activeImages = await database
    .select({ propertyImagePk: propertyImages.propertyImagePk })
    .from(propertyImages)
    .where(
      and(
        eq(propertyImages.propertyPk, property.propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
      ),
    )
    .orderBy(asc(propertyImages.sortOrder), asc(propertyImages.propertyImagePk));

  if (!activeImages.some((img) => img.propertyImagePk === propertyImagePk)) {
    redirect(editPath(publicId, "image-not-found"));
  }

  const reordered = [
    propertyImagePk,
    ...activeImages.map((i) => i.propertyImagePk).filter((id) => id !== propertyImagePk),
  ];
  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    for (let idx = 0; idx < reordered.length; idx++) {
      await transaction
        .update(propertyImages)
        .set({ sortOrder: idx, updatedAt: now })
        .where(eq(propertyImages.propertyImagePk, reordered[idx]!));
    }
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "media.replace",
      targetType: "media",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });

  revalidatePath(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect(`/admin/properties/${encodeURIComponent(publicId)}/edit?notice=updated`);
}

export async function movePropertyImageAction(
  publicId: string,
  propertyImagePk: number,
  direction: "up" | "down",
  _formData: FormData,
): Promise<never> {
  void _formData;
  const property = await getActiveProperty(publicId);
  if (!property) redirect("/admin?error=not-found");
  if (!Number.isSafeInteger(propertyImagePk) || propertyImagePk < 1) {
    redirect(editPath(publicId, "image-invalid"));
  }

  const database = await getApplicationDatabase();
  const activeImages = await database
    .select({ propertyImagePk: propertyImages.propertyImagePk })
    .from(propertyImages)
    .where(
      and(
        eq(propertyImages.propertyPk, property.propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
      ),
    )
    .orderBy(asc(propertyImages.sortOrder), asc(propertyImages.propertyImagePk));

  const currentIdx = activeImages.findIndex((i) => i.propertyImagePk === propertyImagePk);
  if (currentIdx === -1) redirect(editPath(publicId, "image-not-found"));

  const targetIdx = direction === "up" ? currentIdx - 1 : currentIdx + 1;
  if (targetIdx < 0 || targetIdx >= activeImages.length) {
    redirect(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  }

  const reordered = activeImages.map((i) => i.propertyImagePk);
  const [moved] = reordered.splice(currentIdx, 1);
  reordered.splice(targetIdx, 0, moved!);

  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    for (let idx = 0; idx < reordered.length; idx++) {
      await transaction
        .update(propertyImages)
        .set({ sortOrder: idx, updatedAt: now })
        .where(eq(propertyImages.propertyImagePk, reordered[idx]!));
    }
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "media.replace",
      targetType: "media",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });

  revalidatePath(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect(`/admin/properties/${encodeURIComponent(publicId)}/edit?notice=updated`);
}

export async function removePropertyImageAction(
  publicId: string,
  propertyImagePk: number,
  _formData: FormData,
): Promise<never> {
  void _formData;
  const property = await getActiveProperty(publicId);
  if (!property) {
    redirect("/admin?error=not-found");
  }
  const propertyPk = property.propertyPk;

  if (!Number.isSafeInteger(propertyImagePk) || propertyImagePk < 1) {
    redirect(editPath(publicId, "image-invalid"));
  }
  const database = await getApplicationDatabase();
  const rows = await database
    .select({
      mediaPk: propertyImages.mediaPk,
      storageObjectRef: mediaObjects.storageObjectRef,
    })
    .from(propertyImages)
    .innerJoin(mediaObjects, eq(propertyImages.mediaPk, mediaObjects.mediaPk))
    .where(
      and(
        eq(propertyImages.propertyImagePk, propertyImagePk),
        eq(propertyImages.propertyPk, propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
      ),
    )
    .limit(1);
  const image = rows[0];
  if (!image) {
    redirect(editPath(publicId, "image-not-found"));
  }

  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(propertyImages)
      .set({
        associationState: "removed",
        isCurrent: 0,
        updatedAt: now,
      })
      .where(eq(propertyImages.propertyImagePk, propertyImagePk));
    await transaction
      .update(mediaObjects)
      .set({
        uploadState: "removed",
        accessState: "private",
        cleanupState: "pending",
        updatedAt: now,
      })
      .where(eq(mediaObjects.mediaPk, image.mediaPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "media.remove",
      targetType: "media",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  const removed = await removeLocalImage(image.storageObjectRef);
  await database
    .update(mediaObjects)
    .set({
      cleanupState: removed ? "complete" : "pending",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(mediaObjects.mediaPk, image.mediaPk));
  revalidatePath("/admin");
  revalidatePath(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  redirect(`/admin/properties/${encodeURIComponent(publicId)}/edit?notice=image-removed`);
}

export async function retryMediaCleanupAction(
  publicId: string,
  mediaPk: number,
  _formData: FormData,
): Promise<never> {
  void _formData;
  await requireAdminCapability("media:write");
  if (!Number.isSafeInteger(mediaPk) || mediaPk < 1) {
    redirect(editPath(publicId, "image-invalid"));
  }

  const database = await getApplicationDatabase();
  const rows = await database
    .select({
      ownerPropertyPk: mediaObjects.ownerPropertyPk,
      storageObjectRef: mediaObjects.storageObjectRef,
      cleanupState: mediaObjects.cleanupState,
    })
    .from(mediaObjects)
    .innerJoin(properties, eq(mediaObjects.ownerPropertyPk, properties.propertyPk))
    .where(
      and(
        eq(mediaObjects.mediaPk, mediaPk),
        eq(properties.publicId, publicId),
        eq(mediaObjects.cleanupState, "pending"),
        isNull(properties.deletedAt),
      ),
    )
    .limit(1);
  const media = rows[0];
  if (!media) {
    redirect(editPath(publicId, "image-not-found"));
  }

  const removed = await removeLocalImage(media.storageObjectRef);
  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(mediaObjects)
      .set({
        cleanupState: removed ? "complete" : "pending",
        updatedAt: now,
      })
      .where(eq(mediaObjects.mediaPk, mediaPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "media.cleanup.retry",
      targetType: "media",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath(`/admin/properties/${encodeURIComponent(publicId)}/edit`);
  redirect(
    `/admin/properties/${encodeURIComponent(publicId)}/edit?notice=${removed ? "cleanup-complete" : "cleanup-pending"}`,
  );
}
