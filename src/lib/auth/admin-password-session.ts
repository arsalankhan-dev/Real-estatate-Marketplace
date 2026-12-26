import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { adminAuditEvents, adminSessions } from "@/lib/db/schema";
import { getApplicationDatabase } from "@/lib/db/application-database";
import type { AdminAuthState } from "@/modules/admin-auth";
import { isProductionAdminAuthenticationConfigured } from "./admin-credentials";
import { isValidAdminPasswordHash } from "./admin-password";

const SESSION_COOKIE = "admin_session";
const SESSION_LIFETIME_SECONDS = 8 * 60 * 60;

function isLocalAdminSessionEnvironment(): boolean {
  return (
    process.env.APP_ENV === "local" &&
    (process.env.NODE_ENV === "development" ||
      process.env.NODE_ENV === "test")
  );
}

function isAdminPasswordSessionEnvironment(): boolean {
  return (
    isLocalAdminSessionEnvironment() ||
    isProductionAdminAuthenticationConfigured()
  );
}

function clearAdminCookie(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): void {
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: 0,
  });
}

function digestSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function getLocalAdminSessionFingerprint(): Promise<string | null> {
  if (!isLocalAdminSessionEnvironment()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return digestSessionToken(token);
}

function getConfiguredCredentialHash(): string | null {
  const credentialHash = process.env.ADMIN_PASSWORD_HASH;
  if (
    !isAdminPasswordSessionEnvironment() ||
    !isValidAdminPasswordHash(credentialHash)
  ) {
    return null;
  }
  return credentialHash;
}

export function isLocalAdminAuthenticationConfigured(): boolean {
  return (
    isLocalAdminSessionEnvironment() &&
    isValidAdminPasswordHash(process.env.ADMIN_PASSWORD_HASH)
  );
}

function digestCredentialHash(credentialHash: string): string {
  return createHash("sha256").update(credentialHash).digest("hex");
}

export async function getAdminPasswordAuthState(): Promise<AdminAuthState> {
  const credentialHash = getConfiguredCredentialHash();
  if (!credentialHash) {
    return { status: "not-configured" };
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE);
  const token = sessionCookie?.value;
  if (!sessionCookie || !token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return { status: "denied" };
  }

  const database = await getApplicationDatabase();
  const now = new Date().toISOString();
  const tokenHash = digestSessionToken(token);
  const credentialFingerprint = digestCredentialHash(credentialHash);
  const sessions = await database
    .select({
      credentialFingerprint: adminSessions.credentialFingerprint,
      expiresAt: adminSessions.expiresAt,
    })
    .from(adminSessions)
    .where(eq(adminSessions.tokenHash, tokenHash))
    .limit(1);
  const session = sessions[0];

  if (!session || session.expiresAt <= now) {
    return { status: "denied" };
  }

  if (session.credentialFingerprint !== credentialFingerprint) {
    await database.transaction(async (transaction) => {
      const invalidated = await transaction
        .delete(adminSessions)
        .where(
          and(
            eq(adminSessions.tokenHash, tokenHash),
            eq(adminSessions.credentialFingerprint, session.credentialFingerprint),
            gt(adminSessions.expiresAt, now),
          ),
        )
        .returning({ tokenHash: adminSessions.tokenHash });

      if (invalidated.length > 0) {
        await transaction.insert(adminAuditEvents).values({
          action: "admin.session.invalidated",
          targetType: "admin",
          targetId: "admin",
          outcome: "success",
          occurredAt: now,
        });
      }
    });
    return { status: "denied" };
  }

  return {
    status: "authenticated",
    principal: {
      capabilities: [
        "properties:read",
        "properties:write",
        "media:write",
        "content:read",
        "content:write",
        "content:media:write",
      ],
    },
  };
}

export async function createAdminPasswordSession(): Promise<void> {
  const credentialHash = getConfiguredCredentialHash();
  if (!credentialHash) {
    throw new Error("Admin password authentication is not configured.");
  }

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_LIFETIME_SECONDS * 1000,
  ).toISOString();
  const database = await getApplicationDatabase();
  const nowIso = now.toISOString();
  const tokenHash = digestSessionToken(token);
  const credentialFingerprint = digestCredentialHash(credentialHash);
  const cookieStore = await cookies();
  const [loginEvent] = await database.transaction(async (transaction) => {
    await transaction
      .delete(adminSessions)
      .where(lt(adminSessions.expiresAt, nowIso));
    await transaction.insert(adminSessions).values({
      tokenHash,
      credentialFingerprint,
      createdAt: nowIso,
      expiresAt,
    });
    return transaction
      .insert(adminAuditEvents)
      .values({
        action: "admin.login",
        targetType: "admin",
        targetId: "admin",
        outcome: "success",
        occurredAt: nowIso,
      })
      .returning({ auditEventPk: adminAuditEvents.auditEventPk });
  });
  if (!loginEvent) {
    throw new Error("The local admin login audit event was not created.");
  }

  try {
    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/admin",
      maxAge: SESSION_LIFETIME_SECONDS,
    });
  } catch (cookieError) {
    const cleanupErrors: unknown[] = [cookieError];
    try {
      await database.transaction(async (transaction) => {
        await transaction
          .delete(adminSessions)
          .where(eq(adminSessions.tokenHash, tokenHash));
        await transaction
          .update(adminAuditEvents)
          .set({ outcome: "failure" })
          .where(eq(adminAuditEvents.auditEventPk, loginEvent.auditEventPk));
      });
    } catch (cleanupError) {
      cleanupErrors.push(cleanupError);
    }
    try {
      clearAdminCookie(cookieStore);
    } catch (cookieCleanupError) {
      cleanupErrors.push(cookieCleanupError);
    }
    if (cleanupErrors.length > 1) {
      throw new AggregateError(
        cleanupErrors,
        "Local admin session issuance and cleanup did not complete.",
      );
    }
    throw cookieError;
  }
}

export async function revokeAdminPasswordSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const errors: unknown[] = [];
  let database: Awaited<ReturnType<typeof getApplicationDatabase>> | undefined;
  let wasRevoked = false;

  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    const tokenHash = digestSessionToken(token);
    try {
      database = await getApplicationDatabase();
      const revoked = await database
        .delete(adminSessions)
        .where(eq(adminSessions.tokenHash, tokenHash))
        .returning({ tokenHash: adminSessions.tokenHash });
      wasRevoked = revoked.length > 0;
    } catch (error) {
      errors.push(error);
    }
  }

  try {
    clearAdminCookie(cookieStore);
  } catch (error) {
    errors.push(error);
  }

  if (database && wasRevoked) {
    try {
      await database.insert(adminAuditEvents).values({
        action: "admin.logout",
        targetType: "admin",
        targetId: "admin",
        outcome: "success",
        occurredAt: new Date().toISOString(),
      });
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length === 1) {
    throw errors[0];
  }
  if (errors.length > 1) {
    throw new AggregateError(
      errors,
      "Local admin logout and cleanup did not complete.",
    );
  }
}
