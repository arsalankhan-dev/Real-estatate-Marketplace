import sharp, { type Metadata, type OutputInfo } from "sharp";
import { createHash } from "node:crypto";

export const MAX_LOCAL_CONTENT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_LOCAL_CONTENT_IMAGE_PIXELS = 40_000_000;
export const MAX_LOCAL_CONTENT_IMAGE_DIMENSION = 10_000;
export const LOCAL_CONTENT_IMAGE_OUTPUT_DIMENSION = 1_600;

export type LocalContentImageFormat = Readonly<{
  extension: "jpg" | "png" | "webp";
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sharpFormat: "jpeg" | "png" | "webp";
}>;

export type LocalContentMediaUploadResult = Readonly<{
  bytes: Buffer;
  extension: LocalContentImageFormat["extension"];
  mimeType: LocalContentImageFormat["mimeType"];
  widthPx: number;
  heightPx: number;
  byteSize: number;
  contentSha256: string;
}>;

export type LocalContentImageValidationIssue =
  | "rights-confirmation-required"
  | "invalid-size"
  | "unsupported-format"
  | "invalid-image"
  | "image-dimensions-exceeded"
  | "processed-image-too-large";

export type LocalContentImageValidationResult =
  | Readonly<{ success: true; image: LocalContentMediaUploadResult }>
  | Readonly<{ success: false; issue: LocalContentImageValidationIssue }>;

const FORMATS: readonly LocalContentImageFormat[] = [
  { extension: "jpg", mimeType: "image/jpeg", sharpFormat: "jpeg" },
  { extension: "png", mimeType: "image/png", sharpFormat: "png" },
  { extension: "webp", mimeType: "image/webp", sharpFormat: "webp" },
];

export async function validateAndSanitizeLocalContentImage(input: Readonly<{
  bytes: Uint8Array;
  rightsConfirmed: boolean;
}>): Promise<LocalContentImageValidationResult> {
  if (input.rightsConfirmed !== true) {
    return { success: false, issue: "rights-confirmation-required" };
  }
  if (
    !(input.bytes instanceof Uint8Array) ||
    input.bytes.byteLength === 0 ||
    input.bytes.byteLength > MAX_LOCAL_CONTENT_IMAGE_BYTES
  ) {
    return { success: false, issue: "invalid-size" };
  }

  const sourceBytes = Buffer.from(input.bytes);
  let metadata: Metadata;
  try {
    metadata = await sharp(sourceBytes, {
      failOn: "error",
      limitInputPixels: MAX_LOCAL_CONTENT_IMAGE_PIXELS,
      sequentialRead: true,
    }).metadata();
  } catch {
    return { success: false, issue: "invalid-image" };
  }

  const format = FORMATS.find((candidate) => candidate.sharpFormat === metadata.format);
  if (!format) return { success: false, issue: "unsupported-format" };
  if (
    metadata.width === undefined ||
    metadata.height === undefined ||
    metadata.width < 1 ||
    metadata.height < 1 ||
    metadata.width > MAX_LOCAL_CONTENT_IMAGE_DIMENSION ||
    metadata.height > MAX_LOCAL_CONTENT_IMAGE_DIMENSION ||
    metadata.width * metadata.height > MAX_LOCAL_CONTENT_IMAGE_PIXELS
  ) {
    return { success: false, issue: "image-dimensions-exceeded" };
  }

  let output: OutputInfo;
  let sanitized: Buffer;
  try {
    const pipeline = sharp(sourceBytes, {
      failOn: "error",
      limitInputPixels: MAX_LOCAL_CONTENT_IMAGE_PIXELS,
      sequentialRead: true,
    })
      .rotate()
      .resize(LOCAL_CONTENT_IMAGE_OUTPUT_DIMENSION, LOCAL_CONTENT_IMAGE_OUTPUT_DIMENSION, {
        fit: "inside",
        withoutEnlargement: true,
      });
    const encoded =
      format.sharpFormat === "jpeg"
        ? await pipeline.jpeg({ quality: 84, mozjpeg: true }).toBuffer({
            resolveWithObject: true,
          })
        : format.sharpFormat === "webp"
          ? await pipeline.webp({ quality: 84 }).toBuffer({ resolveWithObject: true })
          : await pipeline.png({ compressionLevel: 9 }).toBuffer({
              resolveWithObject: true,
            });
    output = encoded.info;
    sanitized = encoded.data;
  } catch {
    return { success: false, issue: "invalid-image" };
  }

  if (
    output.width < 1 ||
    output.height < 1 ||
    output.width > LOCAL_CONTENT_IMAGE_OUTPUT_DIMENSION ||
    output.height > LOCAL_CONTENT_IMAGE_OUTPUT_DIMENSION ||
    output.width * output.height > MAX_LOCAL_CONTENT_IMAGE_PIXELS
  ) {
    return { success: false, issue: "image-dimensions-exceeded" };
  }
  if (sanitized.length === 0 || sanitized.length > MAX_LOCAL_CONTENT_IMAGE_BYTES) {
    return { success: false, issue: "processed-image-too-large" };
  }

  return {
    success: true,
    image: {
      bytes: sanitized,
      extension: format.extension,
      mimeType: format.mimeType,
      widthPx: output.width,
      heightPx: output.height,
      byteSize: sanitized.length,
      contentSha256: createHash("sha256").update(sanitized).digest("hex"),
    },
  };
}
