import "server-only";

import { redirect } from "next/navigation";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import type { AdminCapability, AdminPrincipal } from "@/modules/admin-auth";

export async function requireAdminCapability(
  capability: AdminCapability,
): Promise<AdminPrincipal> {
  const state = await getAdminAuthState();
  if (
    state.status !== "authenticated" ||
    !hasAdminCapability(state.principal, capability)
  ) {
    redirect("/admin/login?required=1");
  }
  return state.principal;
}
