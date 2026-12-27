import type { Metadata } from "next";
import Link from "next/link";
import { createPropertyDraftAction } from "@/app/admin/property-actions";
import { PropertyForm } from "../property-form";
import { StatePanel } from "@/components/state-panel";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";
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
  title: "Add property",
  robots: { index: false, follow: false },
};

const errors: Record<string, string> = {
  validation: "Enter a title and keep each field within its allowed length.",
};

export default async function NewPropertyPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ error?: string; field?: string; issue?: string }>;
}>) {
  await requireAdminCapability("properties:write");
  const { error, field, issue } = await searchParams;
  const invalidField =
    error === "validation"
      ? propertyFieldNames.find((candidate) => candidate === field)
      : undefined;
  const validationIssue = isValidationIssue(issue) ? issue : undefined;
  const validationMessage =
    invalidField && validationIssue
      ? formatAdminPropertyValidationMessage(invalidField, validationIssue)
      : "Review the property fields and try again.";
  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline" href="/admin">
        Back to properties
      </Link>
      <header className="mt-3">
        <p className="eyebrow">Property management</p>
        <h1 className="display-heading mt-2 text-4xl leading-tight text-foreground sm:text-5xl">
          Add property
        </h1>
        <p className="mt-3 max-w-prose text-secondary">
          New records stay private as drafts. Add information approved by the
          property owner.
        </p>
      </header>
      {error && (
        <div className="mt-5">
          <StatePanel
            announcement="alert"
            id="property-validation-error"
            title="Property was not saved"
            tone="error"
          >
            {error === "validation"
              ? validationMessage
              : errors[error] ?? "The property could not be saved. Try again."}
          </StatePanel>
        </div>
      )}
      <div className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
        <PropertyForm
          action={createPropertyDraftAction}
          invalidFields={invalidField ? [invalidField] : []}
          submitLabel="Save draft"
          validationErrorId={error === "validation" ? "property-validation-error" : undefined}
        />
      </div>
    </div>
  );
}
