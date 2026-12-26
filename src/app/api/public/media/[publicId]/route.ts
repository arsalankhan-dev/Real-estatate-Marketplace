import { getApplicationDatabase } from "@/lib/db/application-database";
import { createPublicMediaResponse } from "@/lib/media/public-media-response";
import { readLocalImage } from "@/lib/media/local-image-storage";

export async function GET(
  _request: Request,
  context: Readonly<{ params: Promise<{ publicId: string }> }>,
): Promise<Response> {
  const { publicId } = await context.params;
  const database = await getApplicationDatabase();
  return createPublicMediaResponse(database, publicId, readLocalImage);
}
