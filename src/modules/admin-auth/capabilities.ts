import type { AdminCapability, AdminPrincipal } from "./types";

export function hasAdminCapability(
  principal: AdminPrincipal | null | undefined,
  capability: AdminCapability,
): boolean {
  if (!principal || !Array.isArray(principal.capabilities)) {
    return false;
  }

  return principal.capabilities.includes(capability);
}
