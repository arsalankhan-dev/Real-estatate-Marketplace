import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const KEY_LENGTH = 32;
const SCRYPT_OPTIONS = {
  N: 32_768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};
const HASH_PREFIX = "scrypt$32768$8$1$";

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}

export function validateAdminPassword(password: string): boolean {
  const length = Array.from(password).length;
  return length >= 14 && length <= 1024;
}

export async function hashAdminPassword(password: string): Promise<string> {
  if (!validateAdminPassword(password)) {
    throw new Error("Admin passwords must be between 14 and 1024 characters.");
  }

  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `${HASH_PREFIX}${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyAdminPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (
    parts.length !== 6 ||
    parts[0] !== "scrypt" ||
    parts[1] !== "32768" ||
    parts[2] !== "8" ||
    parts[3] !== "1" ||
    !/^[A-Za-z0-9_-]{22}$/.test(parts[4] ?? "") ||
    !/^[A-Za-z0-9_-]{43}$/.test(parts[5] ?? "")
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4] ?? "", "base64url");
  const expectedKey = Buffer.from(parts[5] ?? "", "base64url");
  if (salt.length !== 16 || expectedKey.length !== KEY_LENGTH) {
    return false;
  }

  const actualKey = await deriveKey(password, salt);
  return timingSafeEqual(actualKey, expectedKey);
}

export function isValidAdminPasswordHash(value: string | undefined): value is string {
  if (!value) {
    return false;
  }
  const parts = value.split("$");
  return (
    parts.length === 6 &&
    parts[0] === "scrypt" &&
    parts[1] === "32768" &&
    parts[2] === "8" &&
    parts[3] === "1" &&
    /^[A-Za-z0-9_-]{22}$/.test(parts[4] ?? "") &&
    /^[A-Za-z0-9_-]{43}$/.test(parts[5] ?? "")
  );
}
