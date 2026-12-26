import "server-only";

import { and, eq, gt } from "drizzle-orm";
import type { LocalDatabase } from "@/lib/db/client";
import { adminSessions } from "@/lib/db/schema";

export async function hasValidAdminSession(
  database: LocalDatabase,
  tokenDigest: string,
  credentialFingerprint: string,
  now: string,
): Promise<boolean> {
  const sessions = await database
    .select({ tokenHash: adminSessions.tokenHash })
    .from(adminSessions)
    .where(
      and(
        eq(adminSessions.tokenHash, tokenDigest),
        eq(adminSessions.credentialFingerprint, credentialFingerprint),
        gt(adminSessions.expiresAt, now),
      ),
    )
    .limit(1);
  return sessions.length > 0;
}

export async function revokeAdminSession(
  database: LocalDatabase,
  tokenDigest: string,
): Promise<void> {
  await database
    .delete(adminSessions)
    .where(eq(adminSessions.tokenHash, tokenDigest));
}
