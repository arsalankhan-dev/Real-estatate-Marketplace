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
      <div className="grid gap-5 sm:grid-cols-3">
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
            placeholder="For Sale or For Rent"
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
            placeholder="House, Apartment, Plot, Commercial"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="category">
            Category
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.category ?? ""}
            id="category"
            maxLength={80}
            name="category"
            placeholder="e.g. Penthouse, Office, Shop"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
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
            placeholder="e.g. Islamabad"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="areaKey">
            Area / Sector
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.areaKey ?? ""}
            id="areaKey"
            maxLength={120}
            name="areaKey"
            placeholder="e.g. F-10, DHA, Gulberg"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="pricePkr">
            Price (PKR)
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.pricePkr !== null && property?.pricePkr !== undefined ? String(property.pricePkr) : ""}
            id="pricePkr"
            min={0}
            name="pricePkr"
            placeholder="e.g. 45000000"
            type="number"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="areaSize">
            Area size
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.areaSize ?? ""}
            id="areaSize"
            maxLength={40}
            name="areaSize"
            placeholder="e.g. 10 or 2,150"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="areaUnit">
            Area unit
          </label>
          <select
            className={fieldClassName}
            defaultValue={property?.areaUnit ?? ""}
            id="areaUnit"
            name="areaUnit"
          >
            <option value="">Select unit</option>
            <option value="Marla">Marla</option>
            <option value="Kanal">Kanal</option>
            <option value="Sq Ft">Sq Ft</option>
            <option value="Sq Yd">Sq Yd</option>
          </select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="bedrooms">
            Bedrooms
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.bedrooms !== null && property?.bedrooms !== undefined ? String(property.bedrooms) : ""}
            id="bedrooms"
            max={30}
            min={0}
            name="bedrooms"
            type="number"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="bathrooms">
            Bathrooms
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.bathrooms !== null && property?.bathrooms !== undefined ? String(property.bathrooms) : ""}
            id="bathrooms"
            max={30}
            min={0}
            name="bathrooms"
            type="number"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-semibold" htmlFor="demoAddress">
            Demo address
          </label>
          <input
            className={fieldClassName}
            defaultValue={property?.demoAddress ?? ""}
            id="demoAddress"
            maxLength={240}
            name="demoAddress"
            placeholder="Street / Plot (Demo Address)"
          />
        </div>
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
