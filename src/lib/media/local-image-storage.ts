import "server-only";

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const IMAGE_DIRECTORY = resolve(process.cwd(), ".local", "property-images");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 1_000_000;
const MAX_IMAGE_DIMENSION = 1200;

const SYNTHETIC_SVG = Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <rect width="1200" height="800" fill="#e8eee9"/>
    <path d="M0 610 260 360l180 180 220-270 260 300 170-150 110 110v270H0z" fill="#a8b9ae"/>
    <path d="M220 610V390l180-140 180 140v220H220z" fill="#3d5c4b"/>
    <path d="M300 610V430h90v180m90 0V430h50v180" fill="#dce6df"/>
    <text x="600" y="710" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#173b2b">
      SYNTHETIC LOCAL TEST IMAGE
    </text>
  </svg>
`);

export type SupportedImage = Readonly<{
  extension: "jpg" | "png" | "webp";
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}>;

export type SanitizedSyntheticImage = SupportedImage &
  Readonly<{
    bytes: Buffer;
    widthPx: number;
    heightPx: number;
  }>;

const imageFormats: readonly SupportedImage[] = [
  { extension: "jpg", mimeType: "image/jpeg" },
  { extension: "png", mimeType: "image/png" },
  { extension: "webp", mimeType: "image/webp" },
];

const fixtureCache = new Map<string, Promise<Buffer>>();

function getFixtureBytes(image: SupportedImage): Promise<Buffer> {
  const cached = fixtureCache.get(image.extension);
  if (cached) return cached;

  const fixture = (async () => {
    const decoder = sharp(SYNTHETIC_SVG, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    }).resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, {
      fit: "inside",
      withoutEnlargement: true,
    });

    if (image.extension === "jpg") {
      return decoder.jpeg({ quality: 82 }).toBuffer();
    }
    if (image.extension === "webp") {
      return decoder.webp({ quality: 82 }).toBuffer();
    }
    return decoder.png({ compressionLevel: 9 }).toBuffer();
  })();

  fixtureCache.set(image.extension, fixture);
  return fixture;
}

export async function getSyntheticImageFixture(
  extension: SupportedImage["extension"],
): Promise<SanitizedSyntheticImage | null> {
  const format = imageFormats.find((image) => image.extension === extension);
  if (!format) return null;

  const bytes = await getFixtureBytes(format);
  const metadata = await sharp(bytes, {
    failOn: "error",
    limitInputPixels: MAX_IMAGE_PIXELS,
  }).metadata();
  if (
    metadata.format !== (extension === "jpg" ? "jpeg" : extension) ||
    metadata.width === undefined ||
    metadata.height === undefined
  ) {
    throw new Error("The generated synthetic image fixture is invalid.");
  }

  return {
    ...format,
    bytes,
    widthPx: metadata.width,
    heightPx: metadata.height,
  };
}

export async function inspectPropertyImage(
  bytes: Uint8Array,
  options: Readonly<{ rightsConfirmed: boolean }>,
): Promise<SanitizedSyntheticImage | null> {
  if (!options.rightsConfirmed) {
    return null;
  }
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    return null;
  }

  try {
    const source = sharp(Buffer.from(bytes), {
      failOn: "error",
      limitInputPixels: 16_000_000,
    });
    const metadata = await source.metadata();
    const format =
      metadata.format === "jpeg"
        ? imageFormats[0]!
        : metadata.format === "png"
          ? imageFormats[1]!
          : metadata.format === "webp"
            ? imageFormats[2]!
            : null;
    if (!format || metadata.width === undefined || metadata.height === undefined) {
      return null;
    }

    const decoded = source.rotate().resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, {
      fit: "inside",
      withoutEnlargement: true,
    });
    const processed =
      format.extension === "jpg"
        ? await decoded.jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true })
        : format.extension === "webp"
          ? await decoded.webp({ quality: 82 }).toBuffer({ resolveWithObject: true })
          : await decoded.png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true });

    if (
      processed.info.width < 1 ||
      processed.info.height < 1 ||
      processed.data.length > MAX_IMAGE_BYTES
    ) {
      return null;
    }

    return {
      ...format,
      bytes: processed.data,
      widthPx: processed.info.width,
      heightPx: processed.info.height,
    };
  } catch {
    return null;
  }
}

export async function inspectSyntheticImage(
  bytes: Uint8Array,
): Promise<SanitizedSyntheticImage | null> {
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    return null;
  }

  for (const format of imageFormats) {
    const fixtureBytes = await getFixtureBytes(format);
    if (!fixtureBytes.equals(Buffer.from(bytes))) {
      continue;
    }

    const source = sharp(Buffer.from(bytes), {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    });
    const metadata = await source.metadata();
    if (
      metadata.format !== (format.extension === "jpg" ? "jpeg" : format.extension) ||
      metadata.width === undefined ||
      metadata.height === undefined ||
      metadata.width * metadata.height > MAX_IMAGE_PIXELS
    ) {
      return null;
    }

    const decoded = sharp(Buffer.from(bytes), {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    })
      .rotate()
      .resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, {
        fit: "inside",
        withoutEnlargement: true,
      });
    const processed =
      format.extension === "jpg"
        ? await decoded.jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true })
        : format.extension === "webp"
          ? await decoded.webp({ quality: 82 }).toBuffer({ resolveWithObject: true })
          : await decoded.png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true });

    if (
      processed.info.width < 1 ||
      processed.info.height < 1 ||
      processed.info.width * processed.info.height > MAX_IMAGE_PIXELS ||
      processed.data.length > MAX_IMAGE_BYTES
    ) {
      return null;
    }

    return {
      ...format,
      bytes: processed.data,
      widthPx: processed.info.width,
      heightPx: processed.info.height,
    };
  }

  return null;
}

function imagePath(storageObjectRef: string): string {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(
      storageObjectRef,
    )
  ) {
    throw new Error("Invalid local image reference.");
  }
  return join(IMAGE_DIRECTORY, storageObjectRef);
}

export async function writeLocalImage(
  storageObjectRef: string,
  image: SanitizedSyntheticImage,
): Promise<void> {
  if (!storageObjectRef.endsWith(`.${image.extension}`)) {
    throw new Error("The local image reference does not match its format.");
  }
  await mkdir(IMAGE_DIRECTORY, { recursive: true });
  await writeFile(imagePath(storageObjectRef), image.bytes, { flag: "wx" });
}

export function createLocalImageReference(
  extension: SupportedImage["extension"],
): string {
  return `${randomUUID()}.${extension}`;
}

export async function readLocalImage(storageObjectRef: string): Promise<Buffer> {
  return readFile(imagePath(storageObjectRef));
}

export async function removeLocalImage(
  storageObjectRef: string,
  removeFile: typeof rm = rm,
): Promise<boolean> {
  try {
    await removeFile(imagePath(storageObjectRef), { force: true });
    return true;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "EACCES" ||
        error.code === "EPERM" ||
        error.code === "EBUSY" ||
        error.code === "EROFS")
    ) {
      return false;
    }
    throw error;
  }
}

export const MAX_PROPERTY_IMAGE_BYTES = MAX_IMAGE_BYTES;
