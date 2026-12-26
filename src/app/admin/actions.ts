"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createAdminPasswordSession,
  getProductionAdminCredentials,
  isLocalAdminAuthenticationConfigured,
  matchesProductionAdminIdentity,
  revokeAdminPasswordSession,
} from "@/lib/auth";
import {
  isValidAdminPasswordHash,
  validateAdminPassword,
  verifyAdminPassword,
} from "@/lib/auth/admin-password";
import {
  claimRateLimitAudit,
  clearAdminLoginAttempts,
  getAdminLoginClientIp,
  reserveAdminLoginAttempt,
  releaseRateLimitAuditClaim,
} from "@/lib/auth/admin-login-rate-limit";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { adminAuditEvents } from "@/lib/db/schema";
import type { LoginActionState } from "./login/login-state";

async function recordLoginOutcome(
  database: Awaited<ReturnType<typeof getApplicationDatabase>>,
  outcome: "failure" | "denied",
): Promise<void> {
  await database.insert(adminAuditEvents).values({
    action: "admin.login",
    targetType: "admin",
    targetId: "admin",
    outcome,
    occurredAt: new Date().toISOString(),
  });
}

export async function loginAdminAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const productionCredentials = getProductionAdminCredentials();
  const localAuthenticationConfigured =
    isLocalAdminAuthenticationConfigured();
  const configuredHash =
    productionCredentials?.passwordHash ?? process.env.ADMIN_PASSWORD_HASH;

  if (
    (!productionCredentials && !localAuthenticationConfigured) ||
    !isValidAdminPasswordHash(configuredHash)
  ) {
    return {
      status: "unavailable",
      message: "Admin password authentication is not configured.",
    };
  }

  const database = await getApplicationDatabase();
  const requestHeaders = await headers();
  const clientIp = getAdminLoginClientIp(
    requestHeaders.get("x-vercel-forwarded-for") ??
      requestHeaders.get("x-forwarded-for"),
  );
  const accountIdentity = JSON.stringify(
    productionCredentials
      ? [
          productionCredentials.email?.toLowerCase() ?? null,
          productionCredentials.username?.toLowerCase() ?? null,
        ].sort()
      : ["local-admin"],
  );
  const reservation = await reserveAdminLoginAttempt(
    database,
    configuredHash,
    accountIdentity,
    clientIp,
  );

  if (!reservation.allowed) {
    if (claimRateLimitAudit()) {
      try {
        await recordLoginOutcome(database, "denied");
      } catch (error) {
        releaseRateLimitAuditClaim();
        throw error;
      }
    }
    return {
      status: "rate-limited",
      retryAfterSeconds: reservation.retryAfterSeconds,
      message: `Too many sign-in attempts. Try again in ${reservation.retryAfterSeconds} seconds.`,
    };
  }

  const identity = formData.get("identity");
  const password = formData.get("password");
  const identityAccepted =
    !productionCredentials ||
    (typeof identity === "string" &&
      matchesProductionAdminIdentity(identity, productionCredentials));
  if (
    !identityAccepted ||
    typeof password !== "string" ||
    !validateAdminPassword(password) ||
    !(await verifyAdminPassword(password, configuredHash))
  ) {
    await recordLoginOutcome(database, "failure");
    return {
      status: "error",
      message: "The email, username, or password was not accepted.",
    };
  }

  await clearAdminLoginAttempts(
    database,
    configuredHash,
    accountIdentity,
    clientIp,
  );
  await createAdminPasswordSession();
  redirect("/admin");
}

export async function logoutAdminAction(
  _formData: FormData,
): Promise<never> {
  void _formData;
  await revokeAdminPasswordSession();
  redirect("/admin/login");
}
