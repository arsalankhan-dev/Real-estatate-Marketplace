import type { AdminAuthPort } from "./admin-auth-port";
import { getLocalAdminAuthState } from "./local-admin-session";

/** Local-only password/session adapter; it is disabled in production. */
export const defaultAdminAuthPort: AdminAuthPort = {
  getAdminAuthState() {
    return getLocalAdminAuthState();
  },
};
