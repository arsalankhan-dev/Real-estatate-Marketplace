import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { inArray, lte, sql } from "drizzle-orm";
import type { ApplicationDatabase } from "@/lib/db/client";
import { adminLoginRateLimits } from "@/lib/db/schema";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type LoginAttemptReservation =
  | Readonly<{ allowed: true }>
  | Readonly<{ allowed: false; retryAfterSeconds: number }>;

type AttemptBucket = Readonly<{
  bucketHash: string;
  windowStartedAt: string;
  attemptCount: number;
}>;

let rateLimitAuditClaimed = false;

export function getAdminLoginClientIp(value: string | null): string | null {
  const address = value?.split(",")[0]?.trim();
  return address && isIP(address) !== 0 ? address.toLowerCase() : null;
}

function createBucketHash(
  credentialHash: string,
  bucketKey: string,
): string {
  return createHmac("sha256", credentialHash).update(bucketKey).digest("hex");
}

function getBucketHashes(
  credentialHash: string,
  accountIdentity: string,
  clientIp: string | null,
): string[] {
  const hashes = [
    createBucketHash(
      credentialHash,
      `account:${accountIdentity.toLowerCase()}`,
    ),
  ];
  if (clientIp) {
    hashes.push(createBucketHash(credentialHash, `ip:${clientIp}`));
  }
  return hashes;
}

export async function reserveAdminLoginAttempt(
  database: ApplicationDatabase,
  credentialHash: string,
  accountIdentity: string,
  clientIp: string | null,
  now = Date.now(),
): Promise<LoginAttemptReservation> {
  const nowIso = new Date(now).toISOString();
  const cutoff = new Date(now - WINDOW_MS).toISOString();
  const bucketHashes = getBucketHashes(
    credentialHash,
    accountIdentity,
    clientIp,
  );

  await database
    .delete(adminLoginRateLimits)
    .where(lte(adminLoginRateLimits.windowStartedAt, cutoff));

  const buckets: AttemptBucket[] = [];
  for (const bucketHash of bucketHashes) {
    const [bucket] = await database
      .insert(adminLoginRateLimits)
      .values({ bucketHash, windowStartedAt: nowIso, attemptCount: 1 })
      .onConflictDoUpdate({
        target: adminLoginRateLimits.bucketHash,
        set: {
          attemptCount: sql`MIN(${adminLoginRateLimits.attemptCount} + 1, ${MAX_ATTEMPTS + 1})`,
        },
      })
      .returning({
        bucketHash: adminLoginRateLimits.bucketHash,
        windowStartedAt: adminLoginRateLimits.windowStartedAt,
        attemptCount: adminLoginRateLimits.attemptCount,
      });

    if (!bucket) {
      throw new Error("Admin login attempt was not recorded.");
    }
    buckets.push(bucket);
  }

  const blockedBuckets = buckets.filter(
    (bucket) => bucket.attemptCount > MAX_ATTEMPTS,
  );
  if (blockedBuckets.length > 0) {
    const retryAfterSeconds = Math.max(
      ...blockedBuckets.map((bucket) =>
        Math.max(
          1,
          Math.ceil(
            (Date.parse(bucket.windowStartedAt) + WINDOW_MS - now) / 1000,
          ),
        ),
      ),
    );
    return { allowed: false, retryAfterSeconds };
  }

  rateLimitAuditClaimed = false;
  return { allowed: true };
}

export async function clearAdminLoginAttempts(
  database: ApplicationDatabase,
  credentialHash: string,
  accountIdentity: string,
  clientIp: string | null,
): Promise<void> {
  await database
    .delete(adminLoginRateLimits)
    .where(
      inArray(
        adminLoginRateLimits.bucketHash,
        getBucketHashes(credentialHash, accountIdentity, clientIp),
      ),
    );
}

export function claimRateLimitAudit(): boolean {
  if (rateLimitAuditClaimed) {
    return false;
  }

  rateLimitAuditClaimed = true;
  return true;
}

export function releaseRateLimitAuditClaim(): void {
  rateLimitAuditClaimed = false;
}
