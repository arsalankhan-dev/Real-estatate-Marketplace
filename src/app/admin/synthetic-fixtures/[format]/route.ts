import { requireAdminCapability } from "@/lib/auth/require-admin-capability";
import { getSyntheticImageFixture } from "@/lib/media/local-image-storage";

const extensions = ["jpg", "png", "webp"] as const;

export async function GET(
  _request: Request,
  context: Readonly<{ params: Promise<{ format: string }> }>,
): Promise<Response> {
  await requireAdminCapability("media:write");
  const { format } = await context.params;
  const extension = extensions.find((candidate) => candidate === format);
  if (!extension) {
    return new Response("Not found", { status: 404 });
  }

  const fixture = await getSyntheticImageFixture(extension);
  if (!fixture) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(fixture.bytes), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="synthetic-test.${fixture.extension}"`,
      "Content-Length": String(fixture.bytes.length),
      "Content-Type": fixture.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
