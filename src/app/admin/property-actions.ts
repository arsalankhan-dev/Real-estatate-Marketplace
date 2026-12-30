"use server";

import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import { getApplicationDatabase } from "@/lib/db/application-database";
import {
  adminAuditEvents,
  mediaObjects,
  properties,
  propertyImages,
} from "@/lib/db/schema";
import { validateAdminPropertyInput } from "@/modules/properties/admin-validation";

async function requirePropertyWrite(): Promise<void> {
  const state = await getAdminAuthState();
  if (
    state.status !== "authenticated" ||
    !hasAdminCapability(state.principal, "properties:write")
  ) {
    redirect("/admin/login?required=1");
  }
}

function optionalStr(val: FormDataEntryValue | null, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const t = val.trim();
  return t.length > 0 ? t.slice(0, maxLen) : null;
}

function optionalInt(val: FormDataEntryValue | null, max: number): number | null {
  if (typeof val !== "string") return null;
  const t = val.trim();
  if (!/^\d+$/u.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : null;
}

function readExtraPropertyFields(formData: FormData) {
  const areaSize = optionalStr(formData.get("areaSize"), 40);
  const areaUnit = optionalStr(formData.get("areaUnit"), 40);
  const numSize = areaSize ? Number(areaSize.replace(/,/g, "")) : NaN;
  let areaSqFt: number | null = null;
  if (Number.isFinite(numSize) && numSize > 0) {
    if (areaUnit === "Marla") areaSqFt = Math.round(numSize * 272.25);
    else if (areaUnit === "Kanal") areaSqFt = Math.round(numSize * 5445);
    else if (areaUnit === "Sq Yd") areaSqFt = Math.round(numSize * 9);
    else if (areaUnit === "Sq Ft") areaSqFt = Math.round(numSize);
  }
  return {
    category: optionalStr(formData.get("category"), 80),
    areaKey: optionalStr(formData.get("areaKey"), 120),
    demoAddress: optionalStr(formData.get("demoAddress"), 240),
    pricePkr: optionalInt(formData.get("pricePkr"), 10_000_000_000),
    areaSize,
    areaUnit,
    areaSqFt,
    bedrooms: optionalInt(formData.get("bedrooms"), 30),
    bathrooms: optionalInt(formData.get("bathrooms"), 30),
  };
}

function readPropertyInput(formData: FormData) {
  return validateAdminPropertyInput({
    title: formData.get("title"),
    purpose: formData.get("purpose"),
    propertyType: formData.get("propertyType"),
    cityKey: formData.get("cityKey"),
    description: formData.get("description"),
    availabilityState: formData.get("availabilityState"),
  });
}

function propertyPath(publicId: string): string {
  return `/admin/properties/${encodeURIComponent(publicId)}/edit`;
}

export async function createPropertyDraftAction(formData: FormData): Promise<never> {
  await requirePropertyWrite();
  const input = readPropertyInput(formData);
  if (!input.success) {
    redirect(
      `/admin/properties/new?error=validation&field=${input.field}&issue=${input.issue}`,
    );
  }

  const extra = readExtraPropertyFields(formData);
  const database = await getApplicationDatabase();
  const now = new Date().toISOString();
  let publicId = "";
  await database.transaction(async (transaction) => {
    publicId = randomUUID();
    await transaction.insert(properties).values({
      publicId,
      ...input.data,
      ...extra,
      approvalState: "pending",
      publicAuthorized: 0,
      publicationState: "draft",
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.create",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  redirect("/admin?notice=created");
}

export async function updatePropertyAction(
  publicId: string,
  formData: FormData,
): Promise<never> {
  await requirePropertyWrite();
  const input = readPropertyInput(formData);
  if (!input.success) {
    redirect(
      `${propertyPath(publicId)}?error=validation&field=${input.field}&issue=${input.issue}`,
    );
  }

  const database = await getApplicationDatabase();
  const property = await database
    .select({
      propertyPk: properties.propertyPk,
      publicationState: properties.publicationState,
    })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const propertyPk = property[0]?.propertyPk;
  if (propertyPk === undefined) {
    redirect("/admin?error=not-found");
  }
  if (
    property[0]?.publicationState === "published" &&
    !input.data.cityKey
  ) {
    redirect(`${propertyPath(publicId)}?error=incomplete&field=cityKey`);
  }

  const extra = readExtraPropertyFields(formData);
  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(properties)
      .set({ ...input.data, ...extra, updatedAt: now })
      .where(eq(properties.propertyPk, propertyPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.update",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  revalidatePath(propertyPath(publicId));
  redirect(`${propertyPath(publicId)}?notice=updated`);
}

export async function updateAvailabilityAction(
  publicId: string,
  formData: FormData,
): Promise<never> {
  await requirePropertyWrite();
  const availabilityState = formData.get("availabilityState");
  if (availabilityState !== null && typeof availabilityState !== "string") {
    redirect(
      `${propertyPath(publicId)}?error=validation&field=availabilityState&issue=not-text&source=availability`,
    );
  }
  const normalized = typeof availabilityState === "string"
    ? availabilityState.trim()
    : "";
  if (Array.from(normalized).length > 80) {
    redirect(
      `${propertyPath(publicId)}?error=validation&field=availabilityState&issue=too-long&source=availability`,
    );
  }

  const database = await getApplicationDatabase();
  const existing = await database
    .select({ propertyPk: properties.propertyPk })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  if (!existing[0]) {
    redirect("/admin?error=not-found");
  }
  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(properties)
      .set({
        availabilityState: normalized || null,
        updatedAt: now,
      })
      .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.availability.update",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  redirect(`${propertyPath(publicId)}?notice=availability`);
}

export async function publishPropertyAction(
  publicId: string,
  formData: FormData,
): Promise<never> {
  await requirePropertyWrite();
  if (formData.get("confirmAuthorized") !== "on") {
    redirect(`${propertyPath(publicId)}?error=authorization`);
  }

  const database = await getApplicationDatabase();
  const propertyRows = await database
    .select({
      propertyPk: properties.propertyPk,
      title: properties.title,
      cityKey: properties.cityKey,
    })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const property = propertyRows[0];
  if (!property) {
    redirect("/admin?error=not-found");
  }
  const missingTitle = !property.title?.trim();
  const missingCity = !property.cityKey?.trim();
  if (missingTitle || missingCity) {
    const field =
      missingTitle && missingCity
        ? "both"
        : missingTitle
          ? "title"
          : "cityKey";
    redirect(`${propertyPath(publicId)}?error=incomplete&field=${field}`);
  }

  const images = await database
    .select({
      mediaPk: mediaObjects.mediaPk,
      rightsState: mediaObjects.rightsState,
      uploadState: mediaObjects.uploadState,
    })
    .from(propertyImages)
    .innerJoin(mediaObjects, eq(propertyImages.mediaPk, mediaObjects.mediaPk))
    .where(
      and(
        eq(propertyImages.propertyPk, property.propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
      ),
    );
  if (
    images.some(
      (image) =>
        image.rightsState !== "cleared" || image.uploadState !== "available",
    )
  ) {
    redirect(`${propertyPath(publicId)}?error=image-rights`);
  }

  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    for (const image of images) {
      await transaction
        .update(mediaObjects)
        .set({ accessState: "public_eligible", updatedAt: now })
        .where(eq(mediaObjects.mediaPk, image.mediaPk));
    }
    await transaction
      .update(properties)
      .set({
        approvalState: "approved",
        publicAuthorized: 1,
        publicationState: "published",
        publishedAt: now,
        updatedAt: now,
      })
      .where(eq(properties.propertyPk, property.propertyPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.publish",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect(`${propertyPath(publicId)}?notice=published`);
}

export async function unpublishPropertyAction(
  publicId: string,
  _formData: FormData,
): Promise<never> {
  void _formData;
  await requirePropertyWrite();
  const database = await getApplicationDatabase();
  const property = await database
    .select({ propertyPk: properties.propertyPk })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const propertyPk = property[0]?.propertyPk;
  if (propertyPk === undefined) {
    redirect("/admin?error=not-found");
  }

  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(mediaObjects)
      .set({ accessState: "private", updatedAt: now })
      .where(eq(mediaObjects.ownerPropertyPk, propertyPk));
    await transaction
      .update(properties)
      .set({
        publicAuthorized: 0,
        publicationState: "unpublished",
        publishedAt: null,
        updatedAt: now,
      })
      .where(eq(properties.propertyPk, propertyPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.unpublish",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect(`${propertyPath(publicId)}?notice=unpublished`);
}

export async function deletePropertyAction(
  publicId: string,
  _formData: FormData,
): Promise<never> {
  void _formData;
  await requirePropertyWrite();
  const database = await getApplicationDatabase();
  const property = await database
    .select({ propertyPk: properties.propertyPk })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const propertyPk = property[0]?.propertyPk;
  if (propertyPk === undefined) {
    redirect("/admin?error=not-found");
  }

  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(mediaObjects)
      .set({ accessState: "private", updatedAt: now })
      .where(eq(mediaObjects.ownerPropertyPk, propertyPk));
    await transaction
      .update(properties)
      .set({
        deletedAt: now,
        publicAuthorized: 0,
        publicationState: "unpublished",
        publishedAt: null,
        updatedAt: now,
      })
      .where(eq(properties.propertyPk, propertyPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.archive",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  revalidatePath(`/properties/${encodeURIComponent(publicId)}`);
  redirect("/admin?notice=archived");
}

export async function restorePropertyAction(
  publicId: string,
  _formData: FormData,
): Promise<never> {
  void _formData;
  await requirePropertyWrite();
  const database = await getApplicationDatabase();
  const archived = await database
    .select({ propertyPk: properties.propertyPk })
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNotNull(properties.deletedAt)))
    .limit(1);
  const propertyPk = archived[0]?.propertyPk;
  if (propertyPk === undefined) {
    redirect("/admin?error=not-found");
  }
  const now = new Date().toISOString();
  await database.transaction(async (transaction) => {
    await transaction
      .update(properties)
      .set({
        deletedAt: null,
        approvalState: "pending",
        publicAuthorized: 0,
        publicationState: "draft",
        publishedAt: null,
        updatedAt: now,
      })
      .where(eq(properties.propertyPk, propertyPk));
    await transaction.insert(adminAuditEvents).values({
      actorId: "local-admin",
      action: "property.restore",
      targetType: "property",
      targetId: publicId,
      outcome: "success",
      occurredAt: now,
    });
  });
  revalidatePath("/admin");
  redirect("/admin?notice=restored");
}
