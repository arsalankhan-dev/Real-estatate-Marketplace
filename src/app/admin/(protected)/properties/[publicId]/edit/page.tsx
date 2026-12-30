import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { deletePropertyAction, publishPropertyAction, unpublishPropertyAction, updateAvailabilityAction, updatePropertyAction } from "@/app/admin/property-actions";
import {
  movePropertyImageAction,
  removePropertyImageAction,
  retryMediaCleanupAction,
  setCoverPropertyImageAction,
  uploadPropertyImageAction,
} from "@/app/admin/media-actions";
import { StatePanel } from "@/components/state-panel";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { mediaObjects, properties, propertyImages } from "@/lib/db/schema";
import { PropertyForm } from "../../property-form";
import {
  formatAdminPropertyValidationMessage,
  isValidationIssue,
} from "@/modules/properties/admin-validation";

const propertyFieldNames = [
  "title",
  "purpose",
  "propertyType",
  "cityKey",
  "description",
  "availabilityState",
] as const;

export const metadata: Metadata = {
  title: "Edit property",
  robots: { index: false, follow: false },
};

const notices: Record<string, string> = {
  updated: "Property changes were saved.",
  availability: "Availability was updated.",
  published: "Property published.",
  unpublished: "Property unpublished.",
  "image-added": "Image added.",
  "image-removed": "Image removed.",
  "cleanup-complete": "Local image cleanup completed.",
  "cleanup-pending": "Local image cleanup remains pending and needs another retry.",
};

const errors: Record<string, string> = {
  authorization: "Confirm that the property and its content are authorized before publishing.",
  "image-rights": "Confirm that the uploaded images are rights-cleared or demonstration content.",
  "image-required": "Choose a JPEG, PNG, or WebP image.",
  "image-too-large": "Image files must be no larger than 5 MB.",
  "image-type": "The file content must be a supported JPEG, PNG, or WebP image.",
  "image-invalid": "The image reference is invalid.",
  "image-not-found": "The image is no longer available.",
  validation: "Check the property fields and try again.",
};

export default async function EditPropertyPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{
    error?: string;
    field?: string;
    issue?: string;
    notice?: string;
    source?: string;
  }>;
}>) {
  await requireAdminCapability("properties:read");
  const [{ publicId }, query] = await Promise.all([params, searchParams]);
  const invalidField = propertyFieldNames.find(
    (candidate) => candidate === query.field,
  );
  const formInvalidFields =
    query.source !== "availability" &&
    query.error === "incomplete" &&
    query.field === "both"
      ? ["title", "cityKey"] as const
      : query.source !== "availability" &&
          (query.error === "validation" || query.error === "incomplete") &&
          invalidField
        ? [invalidField]
        : [];
  const availabilityInvalid =
    query.source === "availability" &&
    query.error === "validation" &&
    query.field === "availabilityState";
  const imageError = query.error?.startsWith("image-") ?? false;
  const validationIssue = isValidationIssue(query.issue)
    ? query.issue
    : undefined;
  const validationMessage =
    query.error === "incomplete"
      ? query.field === "both"
        ? "Add a property title and city or locality before publishing."
        : invalidField === "title"
        ? "Add a property title before publishing."
        : invalidField === "cityKey"
          ? "Add a city or locality before publishing."
          : "Add a property title and city or locality before publishing."
      : invalidField && validationIssue
        ? formatAdminPropertyValidationMessage(invalidField, validationIssue)
        : "Review the property fields and try again.";
  const database = await getApplicationDatabase();
  const propertyRows = await database
    .select()
    .from(properties)
    .where(and(eq(properties.publicId, publicId), isNull(properties.deletedAt)))
    .limit(1);
  const property = propertyRows[0];
  if (!property) notFound();

  const imageRows = await database
    .select({
      propertyImagePk: propertyImages.propertyImagePk,
      mediaPk: propertyImages.mediaPk,
      publicId: mediaObjects.publicId,
      mimeType: mediaObjects.mimeType,
      byteSize: mediaObjects.byteSize,
      rightsState: mediaObjects.rightsState,
      cleanupState: mediaObjects.cleanupState,
      altText: propertyImages.altText,
    })
    .from(propertyImages)
    .innerJoin(mediaObjects, eq(propertyImages.mediaPk, mediaObjects.mediaPk))
    .where(
      and(
        eq(propertyImages.propertyPk, property.propertyPk),
        eq(propertyImages.associationState, "active"),
        eq(propertyImages.isCurrent, 1),
        eq(mediaObjects.uploadState, "available"),
      ),
    )
    .orderBy(propertyImages.sortOrder, propertyImages.propertyImagePk);

  const cleanupRows = await database
    .select({
      mediaPk: mediaObjects.mediaPk,
      cleanupState: mediaObjects.cleanupState,
      updatedAt: mediaObjects.updatedAt,
    })
    .from(mediaObjects)
    .where(
      and(
        eq(mediaObjects.ownerPropertyPk, property.propertyPk),
        eq(mediaObjects.cleanupState, "pending"),
      ),
    )
    .orderBy(mediaObjects.updatedAt, mediaObjects.mediaPk);

  const updateAction = updatePropertyAction.bind(null, publicId);
  const availabilityAction = updateAvailabilityAction.bind(null, publicId);
  const publishAction = publishPropertyAction.bind(null, publicId);
  const unpublishAction = unpublishPropertyAction.bind(null, publicId);
  const deleteAction = deletePropertyAction.bind(null, publicId);
  const uploadAction = uploadPropertyImageAction.bind(null, publicId);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline" href="/admin">
        Back to properties
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Property reference · {property.publicId}</p>
          <h1 className="display-heading mt-2 text-4xl leading-tight text-foreground sm:text-5xl">
            Edit property
          </h1>
        </div>
        <span className="rounded-full border border-border px-3 py-1.5 text-sm font-medium capitalize text-secondary">
          {property.publicationState}
        </span>
      </div>
      {query.notice && (
        <div className="mt-5">
          <StatePanel
            announcement="status"
            title={query.notice === "cleanup-pending" ? "Cleanup still pending" : "Update complete"}
          >
            {notices[query.notice] ?? "The property was updated."}
          </StatePanel>
        </div>
      )}
      {query.error && (
        <div className="mt-5">
          <StatePanel
            announcement="alert"
            id={imageError ? "property-image-error" : "property-validation-error"}
            title="Action could not be completed"
            tone="error"
          >
            {query.error === "validation" || query.error === "incomplete"
              ? validationMessage
              : errors[query.error] ?? "Check the form and try again."}
          </StatePanel>
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
        <p className="eyebrow">Listing information</p>
        <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">Property details</h2>
        <div className="mt-5">
          <PropertyForm
            action={updateAction}
            invalidFields={formInvalidFields}
            property={property}
            showAvailability={false}
            submitLabel="Save changes"
            validationErrorId={formInvalidFields.length > 0 ? "property-validation-error" : undefined}
          />
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
        <p className="eyebrow">Local media</p>
        <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">Property images</h2>
        <p className="mt-3 max-w-prose text-secondary">
          Local-only storage. Only the generated synthetic fixtures below can be uploaded;
          owner or client photographs are not accepted by this development workflow.
        </p>
        <p className="mt-2 text-sm text-secondary" id="image-upload-help">
          JPEG, PNG, or WebP only; maximum file size 5 MB. Image content is decoded,
          bounded, and re-encoded before local storage.
        </p>
        <ul aria-label="Download synthetic image fixtures" className="mt-3 flex flex-wrap gap-3">
          {(["jpg", "png", "webp"] as const).map((format) => (
            <li key={format}>
              <a
                className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-semibold"
                download
                href={`/admin/synthetic-fixtures/${format}`}
              >
                Download synthetic {format.toUpperCase()}
              </a>
            </li>
          ))}
        </ul>
        {imageRows.length > 0 ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {imageRows.map((image, idx) => (
              <li className="min-w-0 rounded-xl border border-border p-3 sm:p-4" key={image.propertyImagePk}>
                <div className="relative aspect-video overflow-hidden rounded-lg">
                  <Image
                    alt={image.altText ?? "Property image"}
                    className="object-cover"
                    fill
                    src={`/admin/media/${encodeURIComponent(image.publicId)}`}
                    unoptimized
                  />
                  {idx === 0 ? (
                    <span className="absolute left-2 top-2 rounded bg-accent px-2 py-0.5 text-xs font-semibold text-accent-contrast">
                      Cover image
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-secondary">
                  {image.rightsState === "cleared" ? "Rights-cleared" : "Synthetic"} · {image.mimeType} · {image.byteSize ?? 0} bytes
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {idx > 0 ? (
                    <form action={setCoverPropertyImageAction.bind(null, publicId, image.propertyImagePk)}>
                      <button className="min-h-9 rounded-md border border-border px-2.5 text-xs font-semibold hover:border-accent hover:text-accent" type="submit">
                        Set as cover
                      </button>
                    </form>
                  ) : null}
                  {idx > 0 ? (
                    <form action={movePropertyImageAction.bind(null, publicId, image.propertyImagePk, "up")}>
                      <button className="min-h-9 rounded-md border border-border px-2.5 text-xs font-semibold hover:border-accent hover:text-accent" type="submit">
                        Move up
                      </button>
                    </form>
                  ) : null}
                  {idx < imageRows.length - 1 ? (
                    <form action={movePropertyImageAction.bind(null, publicId, image.propertyImagePk, "down")}>
                      <button className="min-h-9 rounded-md border border-border px-2.5 text-xs font-semibold hover:border-accent hover:text-accent" type="submit">
                        Move down
                      </button>
                    </form>
                  ) : null}
                </div>
                <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                  <form action={uploadAction} className="grid min-w-0 content-start gap-2">
                    <input name="replaceImagePk" type="hidden" value={image.propertyImagePk} />
                    <label className="text-sm font-medium">
                      Replace image
                      <input
                        accept="image/jpeg,image/png,image/webp"
                        aria-describedby={`image-upload-help${imageError ? " property-image-error" : ""}`}
                        aria-invalid={imageError ? true : undefined}
                        className="mt-1 block min-h-11 w-full max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-surface-subtle file:px-3 file:font-semibold"
                        name="image"
                        required
                        type="file"
                      />
                    </label>
                    <label className="flex items-start gap-2 text-xs text-secondary">
                      <input className="mt-0.5" defaultChecked name="rightsConfirmed" required type="checkbox" />
                      <span>Confirm rights-cleared image</span>
                    </label>
                    <button className="min-h-11 w-full rounded-lg border border-border px-3 font-semibold transition-colors hover:border-accent hover:text-accent" type="submit">
                      Replace
                    </button>
                  </form>
                  <form action={removePropertyImageAction.bind(null, publicId, image.propertyImagePk)} className="flex items-end">
                    <button className="min-h-11 w-full rounded-lg border border-danger px-3 font-semibold text-danger transition-colors hover:bg-danger/5" type="submit">
                      Remove image
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-secondary">No current images.</p>
        )}
        <form action={uploadAction} className="mt-7 grid max-w-xl gap-3 border-t border-border pt-5">
          <label className="grid gap-2 text-sm font-semibold" htmlFor="property-image">
            Add images (single or multiple)
            <input
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={`image-upload-help${imageError ? " property-image-error" : ""}`}
              aria-invalid={imageError ? true : undefined}
              className="min-h-11 max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-surface-subtle file:px-3 file:font-semibold"
              id="property-image"
              multiple
              name="image"
              required
              type="file"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="property-image-alt">
            Image description (optional)
            <input
              className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              id="property-image-alt"
              maxLength={160}
              name="altText"
              placeholder="e.g. Living room interior"
              type="text"
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-secondary">
            <input className="mt-1" name="rightsConfirmed" required type="checkbox" />
            <span>I confirm these images are licensed or authorized for demonstration/public display.</span>
          </label>
          <button className="min-h-11 w-full rounded-lg border border-border px-4 font-semibold transition-colors hover:border-accent hover:text-accent sm:w-fit" type="submit">
            Upload images
          </button>
        </form>
      </section>

      {cleanupRows.length > 0 ? (
        <section className="mt-5 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
          <p className="eyebrow">Media maintenance</p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">Local cleanup retries</h2>
          <p className="mt-2 text-secondary">
            These removed or replaced local files may still exist on disk.
          </p>
          <ul className="mt-4 grid gap-3">
            {cleanupRows.map((media) => (
              <li
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4 last:border-0"
                key={media.mediaPk}
              >
                <div>
                  <p className="font-medium">Media {media.mediaPk}</p>
                  <p className="text-sm text-secondary">
                    Cleanup pending · updated {media.updatedAt}
                  </p>
                </div>
                <form
                  action={retryMediaCleanupAction.bind(
                    null,
                    publicId,
                    media.mediaPk,
                  )}
                >
                  <button
                    aria-label={`Retry cleanup for media ${media.mediaPk}`}
                    className="min-h-11 rounded-lg border border-border px-4 font-semibold"
                    type="submit"
                  >
                    Retry local cleanup
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-5 grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
        <div>
          <p className="eyebrow">Listing status</p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">Availability and publication</h2>
        </div>
        <form action={availabilityAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="grid gap-2 text-sm font-semibold" htmlFor="availability-update">
            Availability (free text)
            <input
              className="min-h-12 min-w-0 rounded-lg border border-border bg-background px-4 text-foreground"
              aria-describedby={availabilityInvalid ? "property-validation-error" : undefined}
              aria-invalid={availabilityInvalid ? true : undefined}
              defaultValue={property.availabilityState ?? ""}
              id="availability-update"
              maxLength={80}
              name="availabilityState"
            />
          </label>
          <PendingSubmitButton
            className="min-h-11 rounded-lg border border-border px-4 font-semibold disabled:cursor-wait disabled:opacity-70"
            pendingLabel="Saving availability…"
          >
            Save availability
          </PendingSubmitButton>
        </form>
        <div className="flex flex-wrap gap-3">
          {property.publicationState === "published" ? (
            <form action={unpublishAction}>
              <button className="min-h-11 rounded-lg border border-border px-4 font-semibold transition-colors hover:border-accent hover:text-accent" type="submit">
                Unpublish
              </button>
            </form>
          ) : (
            <form action={publishAction} className="grid max-w-xl gap-3">
              <p className="text-sm text-secondary">
                Synthetic local test images are excluded from public publication.
                Public publishing requires approved, rights-cleared media and is
                not enabled until that provider/data gate is implemented.
              </p>
              <label className="flex items-start gap-2 text-sm">
                <input className="mt-1" name="confirmAuthorized" required type="checkbox" />
                <span>I confirm this owner-managed record is authorized and approved for public display.</span>
              </label>
              <button className="min-h-11 w-full rounded-lg bg-accent px-4 font-semibold text-accent-contrast transition-opacity hover:opacity-90 sm:w-fit" type="submit">
                Publish property
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-danger/50 bg-surface p-5 sm:p-8 lg:p-10">
        <p className="eyebrow text-danger">Destructive action</p>
        <h2 className="mt-2 font-serif text-2xl font-medium text-danger">Archive property</h2>
        <p className="mt-2 text-secondary">
          Archiving unpublishes the property and retains its record and image history.
        </p>
        <form action={deleteAction} className="mt-4">
          <button className="min-h-11 rounded-lg border border-danger px-4 font-semibold text-danger transition-colors hover:bg-danger/5" type="submit">
            Archive property
          </button>
        </form>
      </section>
    </div>
  );
}
