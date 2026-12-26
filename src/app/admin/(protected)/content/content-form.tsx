"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  createLocalContentAction,
  issueLocalContentImageUploadAttempt,
  listLocalContentMediaAction,
  removeLocalContentImageAction,
  updateLocalContentAction,
  uploadLocalContentImageAction,
} from "./actions";
import { PreviewLink } from "./content-list";
import type {
  LocalContentAdminEntry,
  LocalContentAdminRelationInput,
  LocalContentRelationType,
  OwnerSuppliedLocalContentFamily,
} from "@/modules/local-content/contracts";
import type { LocalContentPrivateMediaSummary } from "@/modules/local-content/media-port";
import {
  isOwnerSuppliedFamily,
  isSafeLocalContentRelation,
} from "@/modules/local-content/validation";
import {
  LOCAL_CONTENT_RELATION_TYPES,
  OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES,
} from "@/modules/local-content/contracts";

type RelationOption = Pick<
  LocalContentAdminEntry,
  "publicId" | "family" | "title"
>;
type SaveResult = Awaited<ReturnType<typeof createLocalContentAction>>;

type FormValues = Readonly<{
  family: OwnerSuppliedLocalContentFamily;
  title: string;
  slug: string;
  summary: string;
  body: string;
  relations: readonly LocalContentAdminRelationInput[];
}>;

const fieldClass =
  "min-h-12 w-full rounded-xl border border-border bg-background px-3 text-foreground";
const familyLabels: Record<OwnerSuppliedLocalContentFamily, string> = {
  project: "Project",
  developer: "Developer",
  agent: "Agent",
  agency: "Agency",
  location: "City, area or society",
  editorial: "Article or guide",
  author: "Author",
  information: "Information or homepage copy",
};
const relationshipLabels: Record<LocalContentRelationType, string> = {
  related: "Related to",
  parent: "Parent of",
  located_in: "Located in",
  authored_by: "Authored by",
  associated_with: "Associated with",
};

function initialValues(entry?: LocalContentAdminEntry): FormValues {
  return entry
    ? {
        family: entry.family,
        title: entry.title,
        slug: entry.slug,
        summary: entry.summary,
        body: entry.body,
        relations: entry.relations,
      }
    : {
        family: "project",
        title: "",
        slug: "",
        summary: "",
        body: "",
        relations: [],
      };
}

function issueMessage(result: SaveResult | null): string | null {
  if (!result || result.success) return null;
  if (result.error === "invalid-input") {
    switch (result.issue) {
      case "invalid-family":
        return "Choose one of the approved owner-supplied content families.";
      case "invalid-title":
        return "Enter a valid title.";
      case "invalid-slug":
      case "reserved-slug":
        return "Enter a valid slug for this family.";
      case "invalid-summary":
        return "Enter a valid summary.";
      case "invalid-body":
        return "Enter valid body text.";
      case "invalid-relations":
      case "invalid-relation":
        return "Review the typed relations and choose valid owner-supplied targets.";
      default:
        return "Review the fields and try again.";
    }
  }
  if (result.error === "unauthorized") {
    return "The content:write capability is required to save this entry.";
  }
  if (result.error === "not-found") {
    return "This entry is no longer available for editing.";
  }
  if (result.error === "audit-unavailable") {
    return "The change was not accepted because its audit record could not be written.";
  }
  return "The entry could not be saved. Your entered values remain available to retry.";
}

function mediaFailureMessage(error: string): string {
  switch (error) {
    case "unauthorized":
      return "The content:media:write capability is required for this image operation.";
    case "media-invalid":
      return "The image or fresh rights confirmation was invalid. Choose a supported image and confirm its rights for this attempt.";
    case "cleanup-pending":
      return "The media record is unavailable, but local storage cleanup is incomplete and requires operator follow-up.";
    case "not-found":
      return "The entry or image is no longer available in this workspace.";
    case "audit-unavailable":
      return "The image operation was not accepted because its audit record could not be written.";
    default:
      return "The image operation could not be confirmed. Refresh the media inventory before retrying.";
  }
}

function familySupportsRelation(
  sourceFamily: OwnerSuppliedLocalContentFamily,
  targetFamily: OwnerSuppliedLocalContentFamily,
  relationship: LocalContentRelationType,
): boolean {
  return isSafeLocalContentRelation(sourceFamily, targetFamily, relationship);
}

function isLocalContentRelationType(
  value: string,
): value is LocalContentRelationType {
  return LOCAL_CONTENT_RELATION_TYPES.some((candidate) => candidate === value);
}

export function ContentForm({
  entry,
  relationOptions,
  canReadContent,
  canWriteMedia,
  initialMedia,
  initialMediaError,
}: Readonly<{
  entry?: LocalContentAdminEntry;
  relationOptions: readonly RelationOption[];
  canReadContent: boolean;
  canWriteMedia: boolean;
  initialMedia?: readonly LocalContentPrivateMediaSummary[] | null;
  initialMediaError?: string | null;
}>) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(() => initialValues(entry));
  const [dirty, setDirty] = useState(false);
  const handledCreate = useRef(false);
  const submit = async (
    _previous: SaveResult | null,
    formData: FormData,
  ): Promise<SaveResult> => {
    try {
      const saved = entry
        ? await updateLocalContentAction(entry.publicId, formData)
        : await createLocalContentAction(formData);
      if (saved.success) {
        setDirty(false);
        setValues(initialValues(saved.entry));
      }
      return saved;
    } catch {
      return { success: false, error: "persistence-failed" };
    }
  };
  const [result, formAction, pending] = useActionState(submit, null);
  const validationMessage = issueMessage(result);
  const invalidField =
    result && !result.success && result.error === "invalid-input"
      ? result.field
      : undefined;

  useEffect(() => {
    if (!invalidField) return;
    const fieldId =
      invalidField === "family"
        ? "content-family"
        : invalidField === "title"
          ? "content-title"
          : invalidField === "slug"
            ? "content-slug"
            : invalidField === "summary"
              ? "content-summary"
              : invalidField === "body"
                ? "content-body"
                : invalidField === "rightsConfirmed"
                  ? "content-rights-confirmed"
                  : invalidField.startsWith("relations.")
                    ? `content-relation-target-${invalidField.slice("relations.".length)}`
                    : invalidField.startsWith("relations")
                    ? "content-add-relation"
                      : null;
    if (!fieldId) return;
    requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
  }, [invalidField, result]);

  useEffect(() => {
    if (!result?.success) return;
    if (!entry && !handledCreate.current) {
      handledCreate.current = true;
      router.replace(
        `/admin/content/${encodeURIComponent(result.entry.publicId)}/edit?created=1`,
      );
    }
  }, [entry, result, router]);

  useEffect(() => {
    if (!dirty) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [dirty]);

  const change = <K extends keyof FormValues>(
    key: K,
    value: FormValues[K],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const guardNavigation = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      dirty &&
      !window.confirm("This entry has unsaved changes. Leave without saving?")
    ) {
      event.preventDefault();
    }
  };

  return (
    <div className="admin-content-boundary grid gap-7">
      {entry ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-accent underline-offset-4 hover:underline"
            href="/admin/content"
            onClick={guardNavigation}
          >
            Back to content
          </Link>
          {entry.publicationState === "published" &&
          entry.visibilityState === "public" ? (
            <PreviewLink
              className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold no-underline"
              href={`/admin/content/${encodeURIComponent(entry.publicId)}/preview`}
              id={`content-preview-${entry.publicId}`}
              targetId={`content-preview-${entry.publicId}`}
              origin="editor"
              beforeNavigate={guardNavigation}
            >
              Preview
            </PreviewLink>
          ) : null}
        </div>
      ) : null}

      {dirty ? (
        <p className="rounded-lg border border-warning p-3 text-sm text-warning" role="status">
          Unsaved changes. Saving is required before leaving this editor.
        </p>
      ) : null}
      {!dirty && result?.success ? (
        <p className="rounded-lg border border-success p-3 text-secondary" role="status">
          {entry?.publicationState === "published" &&
          result.entry.publicationState === "draft"
            ? "Changes saved. This published entry is now a private Draft."
            : `Changes saved. The entry remains ${result.entry.publicationState} and ${result.entry.visibilityState}.`}
        </p>
      ) : null}
      {validationMessage ? (
        <p className="rounded-lg border border-danger p-3 text-danger" id="content-form-error" role="alert">
          {validationMessage}
        </p>
      ) : null}

      <form action={formAction} className="grid gap-5">
        <div className="grid gap-2">
          <label className="font-medium" htmlFor="content-family">
            Family
          </label>
          <select
            aria-describedby={invalidField === "family" ? "content-form-error" : undefined}
            aria-invalid={invalidField === "family" ? true : undefined}
            className={fieldClass}
            id="content-family"
            name="family"
            onChange={(event) =>
              isOwnerSuppliedFamily(event.currentTarget.value)
                ? change("family", event.currentTarget.value)
                : undefined
            }
            required
            value={values.family}
          >
            {OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES.map((family) => (
              <option key={family} value={family}>
                {familyLabels[family]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <label className="font-medium" htmlFor="content-title">
            Title
          </label>
          <input
            aria-describedby={invalidField === "title" ? "content-form-error" : undefined}
            aria-invalid={invalidField === "title" ? true : undefined}
            className={fieldClass}
            id="content-title"
            name="title"
            onChange={(event) => change("title", event.currentTarget.value)}
            required
            value={values.title}
          />
        </div>
        <div className="grid gap-2">
          <label className="font-medium" htmlFor="content-slug">
            Slug
          </label>
          <input
            aria-describedby={invalidField === "slug" ? "content-form-error" : undefined}
            aria-invalid={invalidField === "slug" ? true : undefined}
            className={fieldClass}
            id="content-slug"
            name="slug"
            onChange={(event) => change("slug", event.currentTarget.value)}
            required
            value={values.slug}
          />
        </div>
        <div className="grid gap-2">
          <label className="font-medium" htmlFor="content-summary">
            Summary
          </label>
          <textarea
            aria-describedby={invalidField === "summary" ? "content-form-error" : undefined}
            aria-invalid={invalidField === "summary" ? true : undefined}
            className="min-h-28 w-full rounded-xl border border-border bg-background px-3 py-3 text-foreground"
            id="content-summary"
            name="summary"
            onChange={(event) => change("summary", event.currentTarget.value)}
            required
            rows={4}
            value={values.summary}
          />
        </div>
        <div className="grid gap-2">
          <label className="font-medium" htmlFor="content-body">
            Body
          </label>
          <textarea
            aria-describedby={invalidField === "body" ? "content-form-error" : undefined}
            aria-invalid={invalidField === "body" ? true : undefined}
            className="min-h-52 w-full rounded-xl border border-border bg-background px-3 py-3 text-foreground"
            id="content-body"
            name="body"
            onChange={(event) => change("body", event.currentTarget.value)}
            required
            rows={8}
            value={values.body}
          />
        </div>

        <fieldset
          aria-describedby={
            invalidField?.startsWith("relations")
              ? "content-form-error"
              : "content-relations-help"
          }
          className="grid gap-4 rounded-xl border border-border p-4"
        >
          <legend className="px-2 font-semibold">Typed relations</legend>
          <p className="text-sm text-secondary" id="content-relations-help">
            Choose only listed owner-supplied targets. Available choices reflect
            current local validation; exact family pairings remain pending owner
            decision.
          </p>
          <input
            name="relations"
            type="hidden"
            value={JSON.stringify(values.relations)}
          />
          {values.relations.map((relation, index) => {
            const compatibleTargets = relationOptions.filter(
              (option) =>
                option.publicId !== entry?.publicId &&
                familySupportsRelation(
                  values.family,
                  option.family,
                  relation.relationship,
                ),
            );
            return (
              <div
                className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                key={`${relation.relationship}-${index}`}
              >
                <label className="grid gap-2 text-sm font-medium">
                  Relationship
                  <select
                    className={fieldClass}
                    onChange={(event) => {
                      const relationship = event.currentTarget.value;
                      if (!isLocalContentRelationType(relationship)) return;
                      const next = [...values.relations];
                      next[index] = {
                        ...relation,
                        relationship,
                      };
                      change("relations", next);
                    }}
                    value={relation.relationship}
                  >
                    {LOCAL_CONTENT_RELATION_TYPES
                      .filter((relationship) =>
                        relationOptions.some((option) =>
                          familySupportsRelation(
                            values.family,
                            option.family,
                            relationship,
                          ),
                        ),
                      )
                      .map((relationship) => (
                        <option key={relationship} value={relationship}>
                          {relationshipLabels[relationship]}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Owner-supplied target
                  <select
                    aria-invalid={
                      invalidField === `relations.${index}` ? true : undefined
                    }
                    aria-describedby={
                      invalidField === `relations.${index}`
                        ? "content-form-error"
                        : undefined
                    }
                    className={fieldClass}
                    id={`content-relation-target-${index}`}
                    onChange={(event) => {
                      const next = [...values.relations];
                      next[index] = {
                        ...relation,
                        targetPublicId: event.currentTarget.value,
                      };
                      change("relations", next);
                    }}
                    value={relation.targetPublicId}
                  >
                    <option value="">Choose an entry</option>
                    {!compatibleTargets.some(
                      (option) => option.publicId === relation.targetPublicId,
                    ) ? (
                      <option disabled value={relation.targetPublicId}>
                        Existing target unavailable
                      </option>
                    ) : null}
                    {compatibleTargets.map((option) => (
                      <option key={option.publicId} value={option.publicId}>
                        {option.title} · {familyLabels[option.family]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  aria-label={`Remove relation ${index + 1}: ${relationshipLabels[relation.relationship]} ${
                    compatibleTargets.find(
                      (option) => option.publicId === relation.targetPublicId,
                    )?.title ?? "entry"
                  }`}
                  className="min-h-11 self-end rounded-lg border border-border px-3 text-sm font-semibold"
                  onClick={() =>
                    change(
                      "relations",
                      values.relations.filter((_, relationIndex) => relationIndex !== index),
                    )
                  }
                  type="button"
                >
                  Remove relation
                </button>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <button
              id="content-add-relation"
              className="min-h-11 rounded-lg border border-border px-4 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              disabled={
                !canReadContent ||
                !LOCAL_CONTENT_RELATION_TYPES.some((relationship) =>
                  relationOptions.some((option) =>
                    familySupportsRelation(
                      values.family,
                      option.family,
                      relationship,
                    ),
                  ),
                )
              }
              onClick={() => {
                const relationship =
                  LOCAL_CONTENT_RELATION_TYPES.find((candidate) =>
                    relationOptions.some((option) =>
                      familySupportsRelation(
                        values.family,
                        option.family,
                        candidate,
                      ),
                    ),
                  );
                if (!relationship) return;
                change("relations", [
                  ...values.relations,
                  { relationship, targetPublicId: "" },
                ]);
              }}
              type="button"
            >
              Add relation
            </button>
            {!canReadContent ? (
              <span className="text-sm text-secondary">
                content:read is required to load relation targets.
              </span>
            ) : null}
          </div>
        </fieldset>

        {dirty ? (
          <p className="text-sm text-secondary">
            Saving an edit to a Published entry changes it to a private Draft.
          </p>
        ) : null}
        <button
          aria-busy={pending}
          className="inline-flex min-h-12 w-fit items-center justify-center rounded-xl bg-accent px-5 py-3 font-semibold text-accent-contrast disabled:cursor-wait disabled:opacity-70"
          disabled={pending}
          type="submit"
        >
          {pending ? "Saving…" : entry ? "Save changes" : "Save private Draft"}
        </button>
        {pending ? (
          <span className="sr-only" role="status">
            Saving content entry.
          </span>
        ) : null}
      </form>

      {entry ? (
        <ContentMediaManager
          canWriteMedia={canWriteMedia}
          initialMedia={initialMedia ?? null}
          initialMediaError={initialMediaError ?? null}
          ownerPublicId={entry.publicId}
        />
      ) : null}
    </div>
  );
}

function ContentMediaManager({
  ownerPublicId,
  initialMedia,
  initialMediaError,
  canWriteMedia,
}: Readonly<{
  ownerPublicId: string;
  initialMedia: readonly LocalContentPrivateMediaSummary[] | null;
  initialMediaError: string | null;
  canWriteMedia: boolean;
}>) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rightsInputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [media, setMedia] =
    useState<readonly LocalContentPrivateMediaSummary[] | null>(initialMedia);
  const [listError, setListError] = useState<string | null>(initialMediaError);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (
      uploadError === "Confirm rights for this upload attempt." ||
      uploadError?.includes("rights")
    ) {
      requestAnimationFrame(() => rightsInputRef.current?.focus());
    }
  }, [uploadError]);

  async function reloadMedia(): Promise<boolean> {
    setLoading(true);
    setListError(null);
    try {
      const result = await listLocalContentMediaAction(ownerPublicId);
      if (!result.success) {
        setMedia(null);
        setListError(result.error);
        return false;
      }
      setMedia(result.media);
      setListError(null);
      return true;
    } catch {
      setMedia(null);
      setListError("persistence-failed");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);
    setNotice(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const image = formData.get("image");
    if (!(image instanceof File) || image.size === 0) {
      setUploadError("Choose a JPEG, PNG or WebP image.");
      setRightsConfirmed(false);
      requestAnimationFrame(() => fileInputRef.current?.focus());
      return;
    }
    if (!rightsConfirmed) {
      setUploadError("Confirm rights for this upload attempt.");
      return;
    }

    setUploading(true);
    try {
      const attempt = await issueLocalContentImageUploadAttempt(ownerPublicId);
      if (!attempt.success) {
        setUploadError(mediaFailureMessage(attempt.error));
        setRightsConfirmed(false);
        return;
      }
      formData.set("attemptToken", attempt.attemptToken);
      const result = await uploadLocalContentImageAction(
        ownerPublicId,
        formData,
      );
      setRightsConfirmed(false);
      if (!result.success) {
        setUploadError(mediaFailureMessage(result.error));
        if (result.error === "cleanup-pending") await reloadMedia();
        return;
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice("Image accepted and processed for the local content entry.");
      const refreshed = await reloadMedia();
      if (!refreshed) {
        setNotice(
          "Image accepted and processed, but the inventory could not be refreshed. Retry loading before removing media.",
        );
      }
      requestAnimationFrame(() => headingRef.current?.focus());
      router.refresh();
    } catch {
      setRightsConfirmed(false);
      setUploadError(
        "The upload result could not be confirmed. Refresh the inventory before retrying.",
      );
      await reloadMedia();
    } finally {
      setUploading(false);
    }
  }

  function handleRemoved(mediaPublicId: string, message: string) {
    setMedia((current) =>
      current?.filter((item) => item.mediaPublicId !== mediaPublicId) ?? null,
    );
    setNotice(message);
    requestAnimationFrame(() => headingRef.current?.focus());
    router.refresh();
  }

  const listErrorMessage = listError
    ? mediaFailureMessage(listError)
    : null;

  return (
    <section
      aria-busy={loading || uploading}
      className="grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-8"
    >
      <div>
        <h2
          className="text-xl font-semibold"
          id="content-media-heading"
          ref={headingRef}
          tabIndex={-1}
        >
          Local content images
        </h2>
        <p className="mt-2 text-secondary">
          This separate local-only image path accepts JPEG, PNG or WebP up to 5
          MB. Each attempt requires fresh rights confirmation; files are decoded,
          re-encoded and stripped of metadata.
        </p>
      </div>

      {notice ? (
        <p className="rounded-lg border border-success p-3 text-secondary" role="status">
          {notice}
        </p>
      ) : null}
      {uploadError ? (
        <p className="rounded-lg border border-danger p-3 text-danger" id="content-media-upload-error" role="alert">
          {uploadError}
        </p>
      ) : null}

      {loading ? (
        <p className="text-secondary" role="status">
          Loading local image inventory…
        </p>
      ) : listErrorMessage ? (
        <div className="grid gap-3">
          <p className="text-danger" role="alert">
            The local image inventory could not be confirmed. No empty state is shown.
          </p>
          <button
            className="min-h-11 w-fit rounded-lg border border-border px-4 font-semibold"
            onClick={() => void reloadMedia()}
            type="button"
          >
            Retry loading images
          </button>
        </div>
      ) : media?.length === 0 ? (
        <p className="rounded-lg border border-border p-4 text-secondary">
          No eligible local images are attached to this entry.
        </p>
      ) : media ? (
        <ul aria-label="Existing local content images" className="grid gap-4 sm:grid-cols-2">
          {media.map((item) => (
            <li
              className="grid gap-3 rounded-xl border border-border p-3"
              key={item.mediaPublicId}
            >
              <div className="overflow-hidden rounded-lg bg-surface-subtle">
                <Image
                  alt=""
                  className="h-auto max-h-64 w-full object-contain"
                  height={item.heightPx}
                  src={`/admin/content/media/${encodeURIComponent(item.mediaPublicId)}`}
                  unoptimized
                  width={item.widthPx}
                />
              </div>
              <p className="break-all text-xs text-secondary">
                {item.mimeType} · {item.widthPx} × {item.heightPx} · {item.byteSize} bytes
              </p>
              {canWriteMedia ? (
                <RemoveMediaControl
                  mediaPublicId={item.mediaPublicId}
                  onRemoved={handleRemoved}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {canWriteMedia ? (
        <form
          className="grid max-w-xl gap-3 border-t border-border pt-5"
          onSubmit={handleUpload}
        >
          <label className="grid gap-2 font-medium" htmlFor="content-image-file">
            Add local image
            <input
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={`content-image-help${uploadError ? " content-media-upload-error" : ""}`}
              aria-invalid={uploadError ? true : undefined}
              className="max-w-full text-sm"
              disabled={uploading}
              id="content-image-file"
              name="image"
              ref={fileInputRef}
              required
              type="file"
            />
          </label>
          <p className="text-sm text-secondary" id="content-image-help">
            Only owner-supplied images with rights you are authorized to confirm
            may be uploaded here. Confirmation is required for every attempt.
          </p>
          <label className="flex items-start gap-2 text-sm">
            <input
              aria-describedby={
                uploadError?.includes("rights")
                  ? "content-media-upload-error"
                  : undefined
              }
              aria-invalid={
                uploadError?.includes("rights") ? true : undefined
              }
              checked={rightsConfirmed}
              disabled={uploading}
              id="content-rights-confirmed"
              name="rightsConfirmed"
              onChange={(event) => setRightsConfirmed(event.currentTarget.checked)}
              ref={rightsInputRef}
              required
              type="checkbox"
              value="on"
            />
            <span>
              I confirm that I am authorized to use this specific owner-supplied
              image.
            </span>
          </label>
          <button
            aria-busy={uploading}
            className="min-h-11 w-fit rounded-lg bg-accent px-4 font-semibold text-accent-contrast disabled:cursor-wait disabled:opacity-60"
            disabled={uploading}
            type="submit"
          >
            {uploading ? "Processing image…" : "Upload image"}
          </button>
          {uploading ? (
            <span className="sr-only" role="status">
              Processing local image upload.
            </span>
          ) : null}
        </form>
      ) : (
        <p className="border-t border-border pt-4 text-sm text-secondary">
          content:media:write is required to add or remove local images.
        </p>
      )}
    </section>
  );
}

function RemoveMediaControl({
  mediaPublicId,
  onRemoved,
}: Readonly<{
  mediaPublicId: string;
  onRemoved: (mediaPublicId: string, message: string) => void;
}>) {
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  function closeDialog(restoreTrigger = true) {
    setConfirming(false);
    setError(null);
    if (!restoreTrigger) return;
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) {
        triggerRef.current.focus();
      } else {
        document.getElementById("content-media-heading")?.focus();
      }
    });
  }

  function removeImage() {
    setPending(true);
    void (async () => {
      try {
        const result = await removeLocalContentImageAction(mediaPublicId);
        if (result.success) {
          closeDialog(false);
          onRemoved(mediaPublicId, "Image record and local storage were removed.");
        } else if (result.error === "cleanup-pending") {
          closeDialog(false);
          onRemoved(
            mediaPublicId,
            "The image record is unavailable, but storage cleanup is incomplete and requires operator follow-up.",
          );
        } else {
          setError(mediaFailureMessage(result.error));
        }
      } catch {
        setError(
          "The remove result could not be confirmed. Refresh the inventory before retrying.",
        );
      } finally {
        setPending(false);
      }
    })();
  }

  return (
    <>
      <button
        aria-label={`Remove local image ${mediaPublicId}`}
        className="min-h-10 w-fit rounded-lg border border-danger px-3 text-sm font-semibold text-danger"
        onClick={(event) => {
          triggerRef.current = event.currentTarget;
          setError(null);
          setConfirming(true);
        }}
        type="button"
      >
        Remove image
      </button>
      <dialog
        aria-describedby={`${dialogId}-description`}
        aria-labelledby={`${dialogId}-title`}
        className="m-auto w-[min(92vw,32rem)] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/50"
        onCancel={(event) => {
          event.preventDefault();
        }}
        ref={dialogRef}
      >
        {confirming ? (
          <div className="p-5 sm:p-7">
            <h3 className="text-xl font-semibold" id={`${dialogId}-title`}>
              Remove local image?
            </h3>
            <p className="mt-3 text-secondary" id={`${dialogId}-description`}>
              The image will be removed from the active entry inventory. If local
              storage cleanup fails, operator follow-up will be required.
            </p>
            {error ? (
              <p className="mt-4 text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                className="min-h-11 rounded-lg border border-border px-4 font-semibold"
                disabled={pending}
                onClick={() => closeDialog()}
                type="button"
              >
                Cancel
              </button>
              <button
                className="min-h-11 rounded-lg border border-danger px-4 font-semibold text-danger disabled:opacity-60"
                disabled={pending}
                onClick={removeImage}
                type="button"
              >
                {pending ? "Removing…" : "Confirm removal"}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
