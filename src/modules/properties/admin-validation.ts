export type AdminPropertyInput = Readonly<{
  title: string;
  purpose: string | null;
  propertyType: string | null;
  cityKey: string | null;
  description: string | null;
  availabilityState: string | null;
}>;

export type AdminPropertyField = keyof AdminPropertyInput;
export type ValidationIssue = "required" | "not-text" | "too-long";

export function isValidationIssue(
  value: string | undefined,
): value is ValidationIssue {
  return value === "required" || value === "not-text" || value === "too-long";
}

export type ValidationResult =
  | Readonly<{ success: true; data: AdminPropertyInput }>
  | Readonly<{
      success: false;
      field: AdminPropertyField;
      issue: ValidationIssue;
    }>;

const fieldDetails: Record<
  AdminPropertyField,
  Readonly<{ label: string; maxLength: number }>
> = {
  title: { label: "Title", maxLength: 160 },
  purpose: { label: "Purpose", maxLength: 80 },
  propertyType: { label: "Property type", maxLength: 80 },
  cityKey: { label: "City or locality", maxLength: 120 },
  description: { label: "Description", maxLength: 10_000 },
  availabilityState: { label: "Availability", maxLength: 80 },
};

export function formatAdminPropertyValidationMessage(
  field: AdminPropertyField,
  issue: ValidationIssue,
): string {
  const details = fieldDetails[field];
  if (issue === "required") {
    return "Enter a property title.";
  }
  if (issue === "not-text") {
    return `${details.label} must be text.`;
  }
  return `${details.label} must be no more than ${details.maxLength} characters.`;
}

function optionalText(
  value: unknown,
  maxLength: number,
): Readonly<{ success: true; value: string | null }> | Readonly<{ success: false; issue: Exclude<ValidationIssue, "required"> }> {
  if (value === undefined || value === null || value === "") {
    return { success: true, value: null };
  }
  if (typeof value !== "string") {
    return { success: false, issue: "not-text" };
  }
  const normalized = value.trim();
  if (Array.from(normalized).length > maxLength) {
    return { success: false, issue: "too-long" };
  }
  return { success: true, value: normalized || null };
}

export function validateAdminPropertyInput(
  input: Readonly<Record<string, unknown>>,
): ValidationResult {
  const title = optionalText(input.title, 160);
  if (!title.success || !title.value) {
    return {
      success: false,
      field: "title",
      issue: title.success ? "required" : title.issue,
    };
  }

  const purpose = optionalText(input.purpose, 80);
  if (!purpose.success) return { ...purpose, field: "purpose" };
  const propertyType = optionalText(input.propertyType, 80);
  if (!propertyType.success) return { ...propertyType, field: "propertyType" };
  const cityKey = optionalText(input.cityKey, 120);
  if (!cityKey.success) return { ...cityKey, field: "cityKey" };
  const description = optionalText(input.description, 10_000);
  if (!description.success) return { ...description, field: "description" };
  const availabilityState = optionalText(input.availabilityState, 80);
  if (!availabilityState.success) {
    return { ...availabilityState, field: "availabilityState" };
  }

  return {
    success: true,
    data: {
      title: title.value,
      purpose: purpose.value,
      propertyType: propertyType.value,
      cityKey: cityKey.value,
      description: description.value,
      availabilityState: availabilityState.value,
    },
  };
}
