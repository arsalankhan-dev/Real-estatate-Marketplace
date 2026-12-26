import "server-only";

import { createHash } from "node:crypto";
import type { LocalDatabase } from "@/lib/db/client";
import { getEligiblePublicMedia } from "@/lib/db/public-media-repository";

export type PublicMediaReader = (
  storageObjectRef: string,
) => Promise<Buffer>;

export async function createPublicMediaResponse(
  database: LocalDatabase,
  publicId: string,
  readImage: PublicMediaReader,
): Promise<Response> {
  let media;
  try {
    media = await getEligiblePublicMedia(database, publicId);
  } catch {
    console.error("Public media lookup failed.");
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (!media) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  let bytes: Buffer;
  try {
    bytes = await readImage(media.storageObjectRef);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("Public media read failed.");
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== media.byteSize || sha256 !== media.contentSha256) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Length": String(bytes.length),
      "Content-Type": media.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
