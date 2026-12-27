import type { Property } from "./types";
import type { AdminPropertyField } from "@/modules/properties/admin-validation";
import { PendingSubmitButton } from "@/components/pending-submit-button";

type PropertyFormProps = Readonly<{
  action: (formData: FormData) => Promise<never>;
  property?: Property;
  submitLabel: string;
  showAvailability?: boolean;
  invalidFields?: readonly AdminPropertyField[];
  validationErrorId?: string;
}>;

const fieldClassName =
  "min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-4 text-foreground";

export function PropertyForm({
  action,
  property,
  submitLabel,
  showAvailability = true,
  invalidFields,
  validationErrorId,
}: PropertyFormProps) {
  return (
    <form action={action} className="grid gap-6">
      {!showAvailability ? (
        <input
          name="availabilityState"
          type="hidden"
          value={property?.availabilityState ?? ""}
        />
      ) : null}
      <div className="grid gap-2">
        <label className="text-sm font-semibold" htmlFor="title">
          Property title <span aria-hidden="true">*</span>
        </label>
        <input
          className={fieldClassName}
          defaultValue={property?.title ?? ""}
          id="title"
          aria-describedby={invalidFields?.includes("title") ? validationErrorId : undefined}
          aria-invalid={invalidFields?.includes("title") ? true : undefined}
          maxLength={160}
          name="title"
          required
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="purpose">
            Purpose
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.purpose ?? ""}
            id="purpose"
            aria-describedby={invalidFields?.includes("purpose") ? validationErrorId : undefined}
            aria-invalid={invalidFields?.includes("purpose") ? true : undefined}
            maxLength={80}
            name="purpose"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="propertyType">
            Property type
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.propertyType ?? ""}
            id="propertyType"
            aria-describedby={invalidFields?.includes("propertyType") ? validationErrorId : undefined}
            aria-invalid={invalidFields?.includes("propertyType") ? true : undefined}
            maxLength={80}
            name="propertyType"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <label className="text-sm font-semibold" htmlFor="cityKey">
          City or locality
        </label>
        <input
          className={fieldClassName}
          defaultValue={property?.cityKey ?? ""}
          id="cityKey"
          aria-describedby={invalidFields?.includes("cityKey") ? validationErrorId : undefined}
          aria-invalid={invalidFields?.includes("cityKey") ? true : undefined}
          maxLength={120}
          name="cityKey"
        />
      </div>
      <div className="grid gap-2">
        <label className="text-sm font-semibold" htmlFor="description">
          Description
        </label>
        <textarea
          className="min-h-40 w-full min-w-0 resize-y rounded-lg border border-border bg-background px-4 py-3 text-foreground"
          defaultValue={property?.description ?? ""}
          id="description"
          aria-describedby={invalidFields?.includes("description") ? validationErrorId : undefined}
          aria-invalid={invalidFields?.includes("description") ? true : undefined}
          maxLength={10_000}
          name="description"
          rows={6}
        />
      </div>
      {showAvailability ? (
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="availabilityState">
            Availability
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.availabilityState ?? ""}
            id="availabilityState"
            aria-describedby={invalidFields?.includes("availabilityState") ? validationErrorId : undefined}
            aria-invalid={invalidFields?.includes("availabilityState") ? true : undefined}
            maxLength={80}
            name="availabilityState"
          />
          <p className="text-sm text-secondary">
            Free text for local admin management; no public filter or vocabulary is configured.
          </p>
        </div>
      ) : null}
      <PendingSubmitButton
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-accent px-5 py-3 font-semibold text-accent-contrast transition-opacity hover:opacity-90 sm:w-fit"
        pendingLabel="Saving…"
      >
        {submitLabel}
      </PendingSubmitButton>
    </form>
  );
}
