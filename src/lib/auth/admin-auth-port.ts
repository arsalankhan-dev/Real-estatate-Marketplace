import type {
  AdminAuthState,
  AdminCapability,
  AdminPrincipal,
} from "../../modules/admin-auth";

export interface AdminAuthPort {
  getAdminAuthState():
    | AdminAuthState
    | Promise<AdminAuthState>;
}

export function isAdminCapability(value: unknown): value is AdminCapability {
  return (
    value === "properties:read" ||
    value === "properties:write" ||
    value === "media:write" ||
    value === "content:read" ||
    value === "content:write" ||
    value === "content:media:write"
  );
}

export function isValidAdminPrincipal(
  value: unknown,
): value is AdminPrincipal {
  if (
    typeof value !== "object" ||
    value === null ||
    !("capabilities" in value)
  ) {
    return false;
  }

  const capabilities = value.capabilities;
  return (
    Array.isArray(capabilities) &&
    capabilities.length > 0 &&
    capabilities.every(isAdminCapability)
  );
}
