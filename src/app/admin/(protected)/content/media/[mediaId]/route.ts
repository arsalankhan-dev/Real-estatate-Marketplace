import { createHash } from "node:crypto";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentMediaRepository } from "@/lib/db/local-content-media-repository";
import { readLocalContentImage } from "@/lib/media/local-content-image-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_IMAGE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
} as const;

const MEDIA_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function isLocalPreviewEnvironment(): boolean {
  const nodeEnvironment = process.env.NODE_ENV;
  return (
    process.env.APP_ENV === "local" &&
    (nodeEnvironment === undefined ||
      nodeEnvironment === "development" ||
      nodeEnvironment === "test")
  );
}

function isLoopbackHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

function isSameOriginLocalRequest(request: Request): boolean {
  try {
    const requestUrl = new URL(request.url);
    if (!isLoopbackHostname(requestUrl.hostname)) return false;

    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite !== null && fetchSite !== "same-origin") return false;
    if (origin !== null) return origin === requestUrl.origin;
    return fetchSite === "same-origin";
  } catch {
    return false;
  }
}

function notFound(): Response {
  return new Response(null, {
    status: 404,
    headers: PRIVATE_IMAGE_HEADERS,
  });
}

export async function GET(
  request: Request,
  { params }: Readonly<{ params: Promise<{ mediaId: string }> }>,
): Promise<Response> {
  if (!isLocalPreviewEnvironment() || !isSameOriginLocalRequest(request)) {
    return notFound();
  }

  const { mediaId } = await params;
  if (!MEDIA_ID_PATTERN.test(mediaId)) return notFound();

  try {
    const authState = await getAdminAuthState();
    if (
      authState.status !== "authenticated" ||
      !hasAdminCapability(authState.principal, "content:read")
    ) {
      return notFound();
    }

    const database = await getApplicationDatabase();
    const media =
      await createLocalContentMediaRepository(database).getEligiblePrivateMedia(
        mediaId,
      );
    if (!media) return notFound();

    const bytes = await readLocalContentImage(media.storageObjectRef);
    if (
      bytes.byteLength !== media.byteSize ||
      createHash("sha256").update(bytes).digest("hex") !== media.contentSha256
    ) {
      return notFound();
    }

    return new Response(new Uint8Array(bytes), {
      headers: {
        ...PRIVATE_IMAGE_HEADERS,
        "Content-Length": String(bytes.byteLength),
        "Content-Type": media.mimeType,
      },
    });
  } catch {
    return notFound();
  }
}
