/**
 * Server-only administrative authorization types.
 *
 * This module deliberately contains no account, identity-provider, session,
 * credential, MFA, or recovery data. A principal represents an authorization
 * result, not an administrator record.
 */

export type AdminCapability =
  | "properties:read"
  | "properties:write"
  | "media:write"
  | "content:read"
  | "content:write"
  | "content:media:write";

export type AdminPrincipal = Readonly<{
  capabilities: readonly AdminCapability[];
}>;

export type AdminAuthState =
  | Readonly<{
      status: "authenticated";
      principal: AdminPrincipal;
    }>
  | Readonly<{
      status: "denied";
    }>
  | Readonly<{
      status: "not-configured";
    }>
  | Readonly<{
      status: "error";
    }>;
