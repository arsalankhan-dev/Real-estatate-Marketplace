import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import sharp from "sharp";

interface OpenverseResult {
  id: string;
  title?: string;
  url: string;
  foreign_landing_url?: string;
  creator?: string;
  license: string;
  license_version?: string;
  license_url?: string;
  source?: string;
  width?: number;
  height?: number;
}

interface OpenverseResponse {
  results: OpenverseResult[];
}

interface AssetManifestEntry {
  filename: string;
  originalSourceUrl: string;
  directImageUrl: string;
  sourceName: string;
  creator: string;
  license: string;
  licenseUrl: string;
  category: string;
  intendedUsage: string;
  widthPx: number;
  heightPx: number;
  byteSize: number;
  sha256: string;
}

interface CategorySpec {
  category: string;
  folder: string;
  prefix: string;
  targetCount: number;
  queries: string[];
  intendedUsage: string;
  maxDimension?: number;
}

const SPECS: CategorySpec[] = [
  {
    category: "agent-portrait",
    folder: "public/demo/agents",
    prefix: "agent",
    targetCount: 14,
    queries: [
      "business portrait headshot",
      "corporate headshot portrait",
      "professional person portrait",
    ],
    intendedUsage: "Fictional demonstration agent profile portrait",
    maxDimension: 900,
  },
  {
    category: "agency-cover",
    folder: "public/demo/agencies",
    prefix: "agency",
    targetCount: 8,
    queries: [
      "modern office building architecture",
      "contemporary glass building lobby",
    ],
    intendedUsage: "Fictional demonstration agency cover image",
  },
  {
    category: "project-cover-and-gallery",
    folder: "public/demo/projects",
    prefix: "project",
    targetCount: 32,
    queries: [
      "modern residential building architecture",
      "apartment complex architecture",
      "modern commercial building plaza",
      "housing community street modern",
    ],
    intendedUsage: "Fictional demonstration real-estate project cover and gallery",
  },
  {
    category: "location-card",
    folder: "public/demo/locations",
    prefix: "location",
    targetCount: 16,
    queries: [
      "islamabad pakistan architecture",
      "lahore pakistan architecture",
      "karachi pakistan skyline",
      "pakistan mountains city",
      "modern city avenue trees",
    ],
    intendedUsage: "Location discovery card and guide cover image",
  },
  {
    category: "article-cover",
    folder: "public/demo/articles",
    prefix: "article",
    targetCount: 12,
    queries: [
      "architectural blueprint desk",
      "home keys real estate",
      "modern house interior architecture",
      "city skyline dusk",
    ],
    intendedUsage: "Demonstration editorial article cover image",
  },
  {
    category: "house-exterior",
    folder: "public/demo/property-pool/house-exterior",
    prefix: "house-ext",
    targetCount: 45,
    queries: [
      "modern house exterior",
      "luxury villa exterior",
      "contemporary residential house",
      "suburban house architecture",
    ],
    intendedUsage: "Demonstration residential house exterior listing photo",
  },
  {
    category: "living-room",
    folder: "public/demo/property-pool/living-room",
    prefix: "living",
    targetCount: 45,
    queries: [
      "modern living room interior",
      "luxury living room sofa",
      "contemporary lounge interior",
    ],
    intendedUsage: "Demonstration property living room interior photo",
  },
  {
    category: "bedroom",
    folder: "public/demo/property-pool/bedroom",
    prefix: "bedroom",
    targetCount: 40,
    queries: [
      "modern bedroom interior",
      "hotel suite bedroom",
      "minimalist bedroom",
    ],
    intendedUsage: "Demonstration property bedroom interior photo",
  },
  {
    category: "kitchen",
    folder: "public/demo/property-pool/kitchen",
    prefix: "kitchen",
    targetCount: 38,
    queries: [
      "modern kitchen interior",
      "contemporary kitchen island",
      "kitchen dining room",
    ],
    intendedUsage: "Demonstration property kitchen interior photo",
  },
  {
    category: "bathroom-balcony",
    folder: "public/demo/property-pool/bathroom-balcony",
    prefix: "bath-balc",
    targetCount: 35,
    queries: [
      "modern bathroom interior",
      "house balcony terrace view",
      "patio garden house",
    ],
    intendedUsage: "Demonstration property bathroom or balcony photo",
  },
  {
    category: "apartment-exterior",
    folder: "public/demo/property-pool/apartment-exterior",
    prefix: "apt-ext",
    targetCount: 25,
    queries: [
      "modern apartment building",
      "residential tower facade",
      "condominium building exterior",
    ],
    intendedUsage: "Demonstration apartment/flat/penthouse exterior photo",
  },
  {
    category: "commercial-office",
    folder: "public/demo/property-pool/commercial-office",
    prefix: "comm-off",
    targetCount: 40,
    queries: [
      "modern office interior",
      "conference room office",
      "commercial building glass",
      "retail shop interior",
    ],
    intendedUsage: "Demonstration commercial building, office, or shop photo",
  },
  {
    category: "plot-land",
    folder: "public/demo/property-pool/plot-land",
    prefix: "plot",
    targetCount: 25,
    queries: [
      "green meadow land landscape",
      "suburban neighborhood road trees",
      "scenic hills green field",
    ],
    intendedUsage: "Demonstration residential or commercial plot surroundings photo",
  },
];

const seenUrls = new Set<string>();
const seenSha256 = new Set<string>();
const manifest: AssetManifestEntry[] = [];

async function fetchOpenversePage(
  query: string,
  page: number,
): Promise<OpenverseResult[]> {
  const params = new URLSearchParams({
    q: query,
    license_type: "commercial",
    extension: "jpg",
    page_size: "50",
    page: String(page),
  });
  const url = `https://api.openverse.org/v1/images/?${params.toString()}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "PakistanRealEstateDemo/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    console.warn(`Openverse HTTP ${res.status} for query="${query}" page=${page}`);
    return [];
  }
  const data = (await res.json()) as OpenverseResponse;
  return data.results ?? [];
}

async function downloadAndSanitize(
  url: string,
  maxDimension: number,
): Promise<{ bytes: Buffer; widthPx: number; heightPx: number; sha256: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "PakistanRealEstateDemo/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) return null;

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength < 10_000 || arrayBuf.byteLength > 15 * 1024 * 1024) {
      return null;
    }

    const inputBuffer = Buffer.from(arrayBuf);
    const meta = await sharp(inputBuffer, { failOn: "error" }).metadata();
    if (!meta.width || !meta.height || meta.width < 500 || meta.height < 350) {
      return null;
    }

    const processed = await sharp(inputBuffer, { failOn: "error" })
      .rotate()
      .resize(maxDimension, maxDimension, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });

    if (processed.data.length > 4.5 * 1024 * 1024) return null;
    const sha256 = createHash("sha256").update(processed.data).digest("hex");
    return {
      bytes: processed.data,
      widthPx: processed.info.width,
      heightPx: processed.info.height,
      sha256,
    };
  } catch {
    return null;
  }
}

async function main() {
  for (const spec of SPECS) {
    const absFolder = resolve(process.cwd(), spec.folder);
    await mkdir(absFolder, { recursive: true });
    let count = 0;

    for (const query of spec.queries) {
      if (count >= spec.targetCount) break;
      for (let page = 1; page <= 2; page++) {
        if (count >= spec.targetCount) break;
        const results = await fetchOpenversePage(query, page);
        for (const item of results) {
          if (count >= spec.targetCount) break;
          if (!item.url || seenUrls.has(item.url)) continue;
          if (!item.license || !["cc0", "pdm", "by", "by-sa"].includes(item.license.toLowerCase())) {
            continue;
          }
          seenUrls.add(item.url);

          const img = await downloadAndSanitize(
            item.url,
            spec.maxDimension ?? 1200,
          );
          if (!img || seenSha256.has(img.sha256)) continue;
          seenSha256.add(img.sha256);

          count += 1;
          const fileName = `${spec.prefix}-${String(count).padStart(3, "0")}.jpg`;
          const relPath = `${spec.folder}/${fileName}`;
          await writeFile(resolve(process.cwd(), relPath), img.bytes);

          manifest.push({
            filename: relPath,
            originalSourceUrl: item.foreign_landing_url || item.url,
            directImageUrl: item.url,
            sourceName: item.source || "openverse",
            creator: item.creator || "Unknown",
            license: item.license.toUpperCase() + (item.license_version ? ` ${item.license_version}` : ""),
            licenseUrl:
              item.license_url ||
              `https://creativecommons.org/licenses/${item.license.toLowerCase()}/4.0/`,
            category: spec.category,
            intendedUsage: spec.intendedUsage,
            widthPx: img.widthPx,
            heightPx: img.heightPx,
            byteSize: img.bytes.length,
            sha256: img.sha256,
          });
        }
      }
    }
    console.log(`[${spec.category}] downloaded ${count}/${spec.targetCount}`);
  }

  const manifestPath = resolve(process.cwd(), "docs/ASSET-MANIFEST.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    totalAssets: manifest.length,
    assets: manifest,
  }, null, 2));

  console.log(`Total assets downloaded & verified: ${manifest.length}`);
  console.log(`Manifest written to docs/ASSET-MANIFEST.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
