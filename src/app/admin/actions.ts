"use server";

import { redirect } from "next/navigation";
import { createLocalAdminSession, revokeLocalAdminSession } from "@/lib/auth";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { adminAuditEvents } from "@/lib/db/schema";
import {
  isValidAdminPasswordHash,
  validateAdminPassword,
  verifyAdminPassword,
} from "@/lib/auth/admin-password";
import {
  claimRateLimitAudit,
  clearLocalLoginAttempts,
  releaseRateLimitAuditClaim,
  reserveLocalLoginAttempt,
} from "@/lib/auth/local-login-rate-limit";
import type { LoginActionState } from "./login/login-state";

async function recordLoginOutcome(
  outcome: "failure" | "denied",
): Promise<void> {
  const database = await getApplicationDatabase();
  await database.insert(adminAuditEvents).values({
    action: "admin.login",
    targetType: "admin",
    targetId: "local-admin",
    outcome,
    occurredAt: new Date().toISOString(),
  });
}

export async function loginAdminAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const configuredHash = process.env.ADMIN_PASSWORD_HASH;
  if (
    process.env.NODE_ENV === "production" ||
    !isValidAdminPasswordHash(configuredHash)
  ) {
    return {
      status: "unavailable",
      message: "Local admin authentication is not configured.",
    };
  }

  if (!reserveLocalLoginAttempt()) {
    if (claimRateLimitAudit()) {
      try {
        await recordLoginOutcome("denied");
      } catch (error) {
        releaseRateLimitAuditClaim();
        throw error;
      }
    }
    return {
      status: "rate-limited",
      message: "Sign-in is temporarily unavailable. Try again later.",
    };
  }

  const password = formData.get("password");
  if (
    typeof password !== "string" ||
    !validateAdminPassword(password) ||
    !(await verifyAdminPassword(password, configuredHash))
  ) {
    await recordLoginOutcome("failure");
    return {
      status: "error",
      message: "The password was not accepted.",
    };
  }

  await createLocalAdminSession();
  clearLocalLoginAttempts();
  redirect("/admin");
}

export async function logoutAdminAction(
  _formData: FormData,
): Promise<never> {
  void _formData;
  await revokeLocalAdminSession();
  redirect("/admin/login");
}
