import "server-only";

import type { AdminAuthState } from "../../modules/admin-auth";
import type { AdminAuthPort } from "./admin-auth-port";
import { isValidAdminPrincipal } from "./admin-auth-port";
import { defaultAdminAuthPort } from "./default-admin-auth-adapter";

/**
 * Return a fail-closed auth state suitable for an App Router server layout.
 *
 * The optional port exists for explicit server-side composition and tests.
 * No route API or provider SDK is imported here.
 */
export async function getAdminAuthState(
  port: AdminAuthPort = defaultAdminAuthPort,
): Promise<AdminAuthState> {
  try {
    const state = await port.getAdminAuthState();

    if (state?.status === "not-configured") {
      return { status: "not-configured" };
    }

    if (state?.status === "denied") {
      return { status: "denied" };
    }

    if (state?.status === "error") {
      return { status: "error" };
    }

    if (
      state?.status === "authenticated" &&
      isValidAdminPrincipal(state.principal)
    ) {
      return {
        status: "authenticated",
        principal: state.principal,
      };
    }

    return { status: "denied" };
  } catch {
    return { status: "error" };
  }
}
