"use server";

import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open } from "node:fs/promises";
import { resolve } from "node:path";
import { revalidatePath } from "next/cache";
import {
  getAdminAuthState,
  getLocalAdminSessionFingerprint,
  hasAdminCapability,
} from "@/lib/auth";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentMediaRepository } from "@/lib/db/local-content-media-repository";
import {
  createLocalContentRepository,
  transitionLocalContentEntryWithOutcome,
} from "@/lib/db/local-content-repository";
import {
  createLocalContentStorageObjectRef,
  localContentImageStorage,
  removeLocalContentImage,
  storeSanitizedLocalContentImage,
} from "@/lib/media/local-content-image-storage";
import {
  MAX_LOCAL_CONTENT_IMAGE_BYTES,
  validateAndSanitizeLocalContentImage,
} from "@/modules/local-content/media-validation";
import { transitionLocalContent } from "@/modules/local-content/lifecycle";
import {
  validateOwnerSuppliedLocalContentInput,
  type LocalContentValidationIssue,
} from "@/modules/local-content/validation";
import type {
  LocalContentAdminEntry,
  OwnerSuppliedLocalContentFamily,
} from "@/modules/local-content/contracts";
import type { LocalContentPrivateMediaSummary } from "@/modules/local-content/media-port";
import { isOwnerSuppliedFamily } from "@/modules/local-content/validation";
import { InvalidLocalContentRelationError } from "@/modules/local-content/validation";

type ActionFailure =
  | "unauthorized"
  | "invalid-input"
  | "not-found"
  | "invalid-transition"
  | "persistence-failed"
  | "audit-unavailable"
  | "media-invalid"
  | "cleanup-pending";

type ActionError = Readonly<{
  success: false;
  error: ActionFailure;
  field?: string;
  issue?: LocalContentValidationIssue;
}>;

type ContentActionResult =
  | Readonly<{ success: true; entry: LocalContentAdminEntry }>
  | ActionError;

type ContentAuditAction =
  | "create"
  | "update"
  | "publish"
  | "unpublish"
  | "archive"
  | "restore"
  | "media-upload"
  | "media-remove"
  | "media-cleanup";

type ContentAuditEvent = Readonly<{
  action: ContentAuditAction;
  targetType: "content" | "media";
  targetId: string;
  outcome: "requested" | "completed" | "failed" | "no-op";
  occurredAt: string;
}>;

const auditFile = resolve(process.cwd(), ".local", "local-content-audit.jsonl");
const MAX_FORM_IMAGE_BYTES = MAX_LOCAL_CONTENT_IMAGE_BYTES;
const MAX_UPLOAD_ATTEMPTS = 1_000;
const UPLOAD_ATTEMPT_LIFETIME_MS = 10 * 60 * 1000;
const contentUploadAttempts = new Map<
  string,
  Readonly<{ sessionFingerprint: string; ownerPublicId: string; expiresAt: number }>
>();

function isLocalContentActionsEnvironment(): boolean {
  const nodeEnvironment = process.env.NODE_ENV;
  return (
    process.env.APP_ENV === "local" &&
    (nodeEnvironment === undefined ||
      nodeEnvironment === "development" ||
      nodeEnvironment === "test")
  );
}

function pruneExpiredUploadAttempts(now: number): void {
  for (const [token, attempt] of contentUploadAttempts) {
    if (attempt.expiresAt <= now) contentUploadAttempts.delete(token);
  }
}

export async function issueLocalContentImageUploadAttempt(
  ownerPublicId: unknown,
): Promise<
  | Readonly<{ success: true; attemptToken: string }>
  | Readonly<{ success: false; error: ActionFailure }>
> {
  const now = Date.now();
  pruneExpiredUploadAttempts(now);
  if (!isLocalContentActionsEnvironment()) return failure("unauthorized");
  if (!(await hasCapability("content:media:write"))) return failure("unauthorized");
  if (
    typeof ownerPublicId !== "string" ||
    ownerPublicId.length === 0 ||
    ownerPublicId.length > 100 ||
    ownerPublicId !== ownerPublicId.trim()
  ) {
    return failure("invalid-input");
  }
  const sessionFingerprint = await getLocalAdminSessionFingerprint();
  if (!sessionFingerprint) return failure("unauthorized");
  if (contentUploadAttempts.size >= MAX_UPLOAD_ATTEMPTS) {
    return failure("persistence-failed");
  }
  const attemptToken = randomUUID();
  contentUploadAttempts.set(attemptToken, {
    sessionFingerprint,
    ownerPublicId,
    expiresAt: now + UPLOAD_ATTEMPT_LIFETIME_MS,
  });
  return { success: true, attemptToken };
}

async function hasCapability(
  capability: "content:read" | "content:write" | "content:media:write",
): Promise<boolean> {
  if (!isLocalContentActionsEnvironment()) return false;
  const state = await getAdminAuthState();
  return (
    state.status === "authenticated" &&
    hasAdminCapability(state.principal, capability)
  );
}

async function appendAuditEvent(event: ContentAuditEvent): Promise<boolean> {
  try {
    await mkdir(resolve(process.cwd(), ".local"), {
      recursive: true,
      mode: 0o700,
    });
    const noFollow = constants.O_NOFOLLOW ?? 0;
    const handle = await open(
      auditFile,
      constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | noFollow,
      0o600,
    );
    try {
      await handle.writeFile(`${JSON.stringify({
        actorId: "local-admin",
        action: `content.${event.action}`,
        targetType: event.targetType,
        targetId: event.targetId,
        outcome: event.outcome,
        occurredAt: event.occurredAt,
      })}\n`, "utf8");
    } finally {
      await handle.close();
    }
    return true;
  } catch {
    return false;
  }
}

function formInput(formData: FormData): unknown {
  const relationsValue = formData.get("relations");
  let relations: unknown = [];
  if (typeof relationsValue === "string" && relationsValue.length > 0) {
    try {
      relations = JSON.parse(relationsValue) as unknown;
    } catch {
      relations = null;
    }
  } else if (relationsValue !== null) {
    relations = null;
  }
  return {
    family: formData.get("family"),
    slug: formData.get("slug"),
    title: formData.get("title"),
    summary: formData.get("summary"),
    body: formData.get("body"),
    relations,
  };
}

function revalidateEntry(entry: LocalContentAdminEntry): void {
  const baseByFamily: Partial<Record<OwnerSuppliedLocalContentFamily, string>> = {
    project: "/projects",
    developer: "/developers",
    agent: "/agents",
    agency: "/agencies",
    location: "/locations",
    editorial: "/articles",
    author: "/authors",
    information: "/",
  };
  revalidatePath("/admin/content");
  revalidatePath("/");
  const basePath = baseByFamily[entry.family];
  if (basePath && basePath !== "/") {
    revalidatePath(basePath);
    revalidatePath(`${basePath}/${encodeURIComponent(entry.slug)}`);
  }
}

function revalidateEntrySafely(entry: LocalContentAdminEntry): void {
  try {
    revalidateEntry(entry);
  } catch {
    // The local mutation is committed; cache invalidation must not misreport it.
  }
}

function failure(error: ActionFailure): ActionError {
  return { success: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function relationFailure(error: unknown): ActionError | null {
  return error instanceof InvalidLocalContentRelationError
    ? failure("invalid-input")
    : null;
}

export async function listLocalContentAction(
  input: unknown = {},
): Promise<
  | Readonly<{ success: true; entries: readonly LocalContentAdminEntry[] }>
  | Readonly<{ success: false; error: ActionFailure }>
> {
  if (!(await hasCapability("content:read"))) return failure("unauthorized");
  if (
    !isRecord(input) ||
    Object.keys(input).some((key) => !["family", "includeArchived"].includes(key))
  ) {
    return failure("invalid-input");
  }
  if (
    (input.family !== undefined && !isOwnerSuppliedFamily(input.family)) ||
    (input.includeArchived !== undefined &&
      typeof input.includeArchived !== "boolean")
  ) {
    return failure("invalid-input");
  }
  const query = {
    ...(input.family !== undefined && isOwnerSuppliedFamily(input.family)
      ? { family: input.family }
      : {}),
    ...(typeof input.includeArchived === "boolean"
      ? { includeArchived: input.includeArchived }
      : {}),
  };
  try {
    const database = await getApplicationDatabase();
    const entries = await createLocalContentRepository(database).listAdmin(query);
    return { success: true, entries };
  } catch {
    return failure("persistence-failed");
  }
}

export async function getLocalContentAction(
  publicId: unknown,
): Promise<ContentActionResult> {
  if (!(await hasCapability("content:read"))) return failure("unauthorized");
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 100 ||
    publicId !== publicId.trim()
  ) {
    return failure("invalid-input");
  }
  try {
    const database = await getApplicationDatabase();
    const entry = await createLocalContentRepository(database).getAdminByPublicId(publicId);
    return entry ? { success: true, entry } : failure("not-found");
  } catch {
    return failure("persistence-failed");
  }
}

export async function listLocalContentMediaAction(
  ownerPublicId: unknown,
): Promise<
  | Readonly<{
      success: true;
      media: readonly LocalContentPrivateMediaSummary[];
    }>
  | Readonly<{ success: false; error: ActionFailure }>
> {
  if (!(await hasCapability("content:read"))) return failure("unauthorized");
  if (
    typeof ownerPublicId !== "string" ||
    ownerPublicId.length === 0 ||
    ownerPublicId.length > 100 ||
    ownerPublicId !== ownerPublicId.trim() ||
    ownerPublicId.includes("\u0000")
  ) {
    return failure("invalid-input");
  }
  try {
    const database = await getApplicationDatabase();
    const media =
      await createLocalContentMediaRepository(
        database,
      ).listEligiblePrivateMediaForOwner(ownerPublicId);
    return media ? { success: true, media } : failure("not-found");
  } catch {
    return failure("persistence-failed");
  }
}

export async function createLocalContentAction(
  formData: FormData,
): Promise<ContentActionResult> {
  if (!(await hasCapability("content:write"))) return failure("unauthorized");
  if (!(formData instanceof FormData)) return failure("invalid-input");
  const validation = validateOwnerSuppliedLocalContentInput(formInput(formData));
  if (!validation.success) {
    return {
      success: false,
      error: "invalid-input",
      field: validation.field,
      issue: validation.issue,
    };
  }
  const publicId = randomUUID();
  const requestedAt = new Date().toISOString();
  const audit = {
    action: "create",
    targetType: "content",
    targetId: publicId,
    occurredAt: requestedAt,
  } as const;
  if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
    return failure("audit-unavailable");
  }
  try {
    const database = await getApplicationDatabase();
    const entry = await createLocalContentRepository(database).createDraft(
      validation.data,
      publicId,
    );
    await appendAuditEvent({
      ...audit,
      outcome: "completed",
      occurredAt: new Date().toISOString(),
    });
    revalidateEntrySafely(entry);
    return { success: true, entry };
  } catch (error) {
    const invalidRelation = relationFailure(error);
    await appendAuditEvent({
      ...audit,
      outcome: "failed",
      occurredAt: new Date().toISOString(),
    });
    if (invalidRelation) return invalidRelation;
    return failure("persistence-failed");
  }
}

export async function updateLocalContentAction(
  publicId: unknown,
  formData: FormData,
): Promise<ContentActionResult> {
  if (!(await hasCapability("content:write"))) return failure("unauthorized");
  if (!(formData instanceof FormData)) return failure("invalid-input");
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 100 ||
    publicId !== publicId.trim()
  ) {
    return failure("invalid-input");
  }
  const validation = validateOwnerSuppliedLocalContentInput(formInput(formData));
  if (!validation.success) {
    return {
      success: false,
      error: "invalid-input",
      field: validation.field,
      issue: validation.issue,
    };
  }
  const requestedAt = new Date().toISOString();
  const audit = {
    action: "update",
    targetType: "content",
    targetId: publicId,
    occurredAt: requestedAt,
  } as const;
  if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
    return failure("audit-unavailable");
  }
  try {
    const database = await getApplicationDatabase();
    const repository = createLocalContentRepository(database);
    const existing = await repository.getAdminByPublicId(publicId);
    if (!existing || existing.publicationState === "archived") {
      await appendAuditEvent({
        ...audit,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("not-found");
    }
    const entry = await repository.updateEntry(publicId, validation.data);
    if (!entry) {
      await appendAuditEvent({
        ...audit,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("not-found");
    }
    await appendAuditEvent({
      ...audit,
      outcome: "completed",
      occurredAt: new Date().toISOString(),
    });
    revalidateEntrySafely(entry);
    return { success: true, entry };
  } catch (error) {
    const invalidRelation = relationFailure(error);
    await appendAuditEvent({
      ...audit,
      outcome: "failed",
      occurredAt: new Date().toISOString(),
    });
    if (invalidRelation) return invalidRelation;
    return failure("persistence-failed");
  }
}

export async function transitionLocalContentAction(
  publicId: unknown,
  operation: unknown,
): Promise<ContentActionResult> {
  if (!(await hasCapability("content:write"))) return failure("unauthorized");
  if (
    typeof publicId !== "string" ||
    publicId.length === 0 ||
    publicId.length > 100 ||
    publicId !== publicId.trim() ||
    (operation !== "publish" &&
      operation !== "unpublish" &&
      operation !== "archive" &&
      operation !== "restore")
  ) {
    return failure("invalid-input");
  }
  const now = new Date().toISOString();
  const audit = {
    action: operation,
    targetType: "content",
    targetId: publicId,
    occurredAt: now,
  } as const;
  try {
    const database = await getApplicationDatabase();
    const repository = createLocalContentRepository(database);
    const existing = await repository.getAdminByPublicId(publicId);
    if (
      operation === "publish" &&
      existing?.publicationState === "published"
    ) {
      if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
        return failure("audit-unavailable");
      }
      await appendAuditEvent({ ...audit, outcome: "no-op" });
      return { success: true, entry: existing };
    }
    if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
      return failure("audit-unavailable");
    }
    if (!existing) {
      await appendAuditEvent({
        ...audit,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("not-found");
    }
    if (!transitionLocalContent(existing.publicationState, operation).success) {
      await appendAuditEvent({
        ...audit,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("invalid-transition");
    }
    const transition = await transitionLocalContentEntryWithOutcome(
      database,
      publicId,
      operation,
    );
    const entry = transition.entry;
    if (!entry) {
      await appendAuditEvent({
        ...audit,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("not-found");
    }
    await appendAuditEvent({
      ...audit,
      outcome: transition.changed ? "completed" : "no-op",
      occurredAt: new Date().toISOString(),
    });
    revalidateEntrySafely(entry);
    return { success: true, entry };
  } catch {
    await appendAuditEvent({
      ...audit,
      outcome: "failed",
      occurredAt: new Date().toISOString(),
    });
    return failure("persistence-failed");
  }
}

export async function uploadLocalContentImageAction(
  ownerPublicId: unknown,
  formData: FormData,
): Promise<
  | Readonly<{ success: true; mediaPublicId: string }>
  | Readonly<{ success: false; error: ActionFailure }>
> {
  if (!(await hasCapability("content:media:write"))) return failure("unauthorized");
  if (!(formData instanceof FormData)) return failure("invalid-input");
  if (
    typeof ownerPublicId !== "string" ||
    ownerPublicId.length === 0 ||
    ownerPublicId.length > 100 ||
    ownerPublicId !== ownerPublicId.trim()
  ) {
    return failure("invalid-input");
  }
  const file = formData.get("image");
  const attemptToken = formData.get("attemptToken");
  if (
    !(file instanceof Blob) ||
    file.size === 0 ||
    file.size > MAX_FORM_IMAGE_BYTES ||
    formData.get("rightsConfirmed") !== "on" ||
    typeof attemptToken !== "string"
  ) {
    return failure("media-invalid");
  }
  const sessionFingerprint = await getLocalAdminSessionFingerprint();
  pruneExpiredUploadAttempts(Date.now());
  const attempt = contentUploadAttempts.get(attemptToken);
  contentUploadAttempts.delete(attemptToken);
  if (
    !sessionFingerprint ||
    !attempt ||
    attempt.sessionFingerprint !== sessionFingerprint ||
    attempt.ownerPublicId !== ownerPublicId ||
    attempt.expiresAt <= Date.now()
  ) {
    return failure("media-invalid");
  }
  const prepared = await validateAndSanitizeLocalContentImage({
    bytes: new Uint8Array(await file.arrayBuffer()),
    rightsConfirmed: true,
  });
  if (!prepared.success) return failure("media-invalid");

  const storageObjectRef = createLocalContentStorageObjectRef(
    prepared.image.extension,
  );
  const requestedAt = new Date().toISOString();
  let mediaPublicId: string | null = null;
  const auditTargetId = randomUUID();
  const audit = {
    action: "media-upload",
    targetType: "media",
    targetId: auditTargetId,
    occurredAt: requestedAt,
  } as const;
  if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
    return failure("audit-unavailable");
  }

  try {
    const database = await getApplicationDatabase();
    const mediaRepository = createLocalContentMediaRepository(database);
    mediaPublicId = await mediaRepository.createPendingUpload({
      publicId: auditTargetId,
      ownerPublicId,
      storageObjectRef,
      rightsConfirmedAt: requestedAt,
    });
    await storeSanitizedLocalContentImage(storageObjectRef, prepared.image);
    const available = await mediaRepository.markUploadAvailable({
      publicId: mediaPublicId,
      mimeType: prepared.image.mimeType,
      widthPx: prepared.image.widthPx,
      heightPx: prepared.image.heightPx,
      byteSize: prepared.image.byteSize,
      contentSha256: prepared.image.contentSha256,
    });
    if (!available) throw new Error("Upload row was no longer pending.");
    await appendAuditEvent({
      ...audit,
      targetId: mediaPublicId,
      outcome: "completed",
      occurredAt: new Date().toISOString(),
    });
    return { success: true, mediaPublicId };
  } catch {
    let cleaned = true;
    if (mediaPublicId) {
      try {
        cleaned = await removeLocalContentImage(storageObjectRef);
      } catch {
        cleaned = false;
      }
    }
    if (mediaPublicId) {
      try {
        await createLocalContentMediaRepository(
          await getApplicationDatabase(),
        ).markUploadFailed({
          publicId: mediaPublicId,
          cleanupState: cleaned ? "complete" : "pending",
        });
      } catch {
        cleaned = false;
      }
    }
    await appendAuditEvent({
      ...audit,
      outcome: "failed",
      occurredAt: new Date().toISOString(),
    });
    return failure(cleaned ? "persistence-failed" : "cleanup-pending");
  }
}

export async function removeLocalContentImageAction(
  mediaPublicId: unknown,
): Promise<Readonly<{ success: true }> | Readonly<{ success: false; error: ActionFailure }>> {
  if (!(await hasCapability("content:media:write"))) return failure("unauthorized");
  if (
    typeof mediaPublicId !== "string" ||
    mediaPublicId.length === 0 ||
    mediaPublicId.length > 100 ||
    mediaPublicId !== mediaPublicId.trim()
  ) {
    return failure("invalid-input");
  }
  const audit = {
    action: "media-remove",
    targetType: "media",
    targetId: mediaPublicId,
    occurredAt: new Date().toISOString(),
  } as const;
  if (!(await appendAuditEvent({ ...audit, outcome: "requested" }))) {
    return failure("audit-unavailable");
  }
  let wasMarkedRemoved = false;
  try {
    const database = await getApplicationDatabase();
    const repository = createLocalContentMediaRepository(database);
    const removedAt = new Date().toISOString();
    const storageObjectRef = await repository.markRemoved(mediaPublicId, removedAt);
    if (!storageObjectRef) {
      await appendAuditEvent({ ...audit, outcome: "failed", occurredAt: new Date().toISOString() });
      return failure("not-found");
    }
    wasMarkedRemoved = true;
    await appendAuditEvent({
      ...audit,
      outcome: "completed",
      occurredAt: new Date().toISOString(),
    });
    let cleaned = false;
    try {
      cleaned = await localContentImageStorage.removeObject(storageObjectRef);
    } catch {
      cleaned = false;
    }
    const cleanupUpdatedAt = new Date().toISOString();
    try {
      await repository.recordCleanupResult(
        mediaPublicId,
        cleaned ? "complete" : "failed",
        cleanupUpdatedAt,
      );
    } catch {
      cleaned = false;
    }
    await appendAuditEvent({
      action: "media-cleanup",
      targetType: "media",
      targetId: mediaPublicId,
      outcome: cleaned ? "completed" : "failed",
      occurredAt: cleanupUpdatedAt,
    });
    return cleaned ? { success: true } : failure("cleanup-pending");
  } catch {
    if (wasMarkedRemoved) {
      await appendAuditEvent({
        action: "media-cleanup",
        targetType: "media",
        targetId: mediaPublicId,
        outcome: "failed",
        occurredAt: new Date().toISOString(),
      });
      return failure("cleanup-pending");
    }
    await appendAuditEvent({
      ...audit,
      outcome: "failed",
      occurredAt: new Date().toISOString(),
    });
    return failure("persistence-failed");
  }
}
