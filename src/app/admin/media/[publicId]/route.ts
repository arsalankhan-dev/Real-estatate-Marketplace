import { and, eq } from "drizzle-orm";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { mediaObjects } from "@/lib/db/schema";
import { readLocalImage } from "@/lib/media/local-image-storage";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";

export const runtime = "nodejs";

const imageContentTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function GET(
  _request: Request,
  { params }: Readonly<{ params: Promise<{ publicId: string }> }>,
) {
  await requireAdminCapability("properties:read");
  const { publicId } = await params;
  const database = await getApplicationDatabase();
  const rows = await database
    .select({
      storageObjectRef: mediaObjects.storageObjectRef,
      mimeType: mediaObjects.mimeType,
    })
    .from(mediaObjects)
    .where(
      and(
        eq(mediaObjects.publicId, publicId),
        eq(mediaObjects.uploadState, "available"),
      ),
    )
    .limit(1);
  const image = rows[0];
  if (
    !image ||
    !image.mimeType ||
    !imageContentTypes.has(image.mimeType)
  ) {
    return new Response(null, { status: 404 });
  }

  try {
    const bytes = await readLocalImage(image.storageObjectRef);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Length": String(bytes.byteLength),
        "Content-Type": image.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return new Response(null, { status: 404 });
    }
    throw error;
  }
}
