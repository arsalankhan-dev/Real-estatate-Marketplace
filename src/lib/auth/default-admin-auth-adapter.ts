import type { AdminAuthPort } from "./admin-auth-port";
import { getAdminPasswordAuthState } from "./admin-password-session";

export const defaultAdminAuthPort: AdminAuthPort = {
  getAdminAuthState() {
    return getAdminPasswordAuthState();
  },
};
