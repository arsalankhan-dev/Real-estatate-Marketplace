const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

let attempts: number[] = [];
let rateLimitAuditClaimed = false;

export function reserveLocalLoginAttempt(now = Date.now()): boolean {
  attempts = attempts.filter((timestamp) => now - timestamp < WINDOW_MS);
  if (attempts.length >= MAX_FAILURES) {
    return false;
  }

  rateLimitAuditClaimed = false;
  attempts.push(now);
  return true;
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

export function clearLocalLoginAttempts(): void {
  attempts = [];
  rateLimitAuditClaimed = false;
}
