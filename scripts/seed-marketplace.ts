import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@libsql/client";
import { and, eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import sharp from "sharp";
import {
  localContentEntries,
  localContentEntryRelations,
  mediaObjects,
  properties,
  propertyImages,
} from "../src/lib/db/schema";

interface ManifestAsset {
  filename: string;
  publicPath: string;
  category: string;
  description: string;
}

interface AssetManifest {
  assets: ManifestAsset[];
}

function toSqFt(size: number, unit: "Marla" | "Kanal" | "Sq Ft" | "Sq Yd"): number {
  if (unit === "Marla") return Math.round(size * 272.25);
  if (unit === "Kanal") return Math.round(size * 5445);
  if (unit === "Sq Yd") return Math.round(size * 9);
  return Math.round(size);
}

async function copyPoolImageToPropertyStorage(
  sourceRelPath: string,
): Promise<{
  storageObjectRef: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
  sha256: string;
}> {
  const normalized = sourceRelPath.startsWith("/demo/")
    ? `public${sourceRelPath}`
    : sourceRelPath;
  const absSource = resolve(process.cwd(), normalized);
  const input = await readFile(absSource);
  const processed = await sharp(input)
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const storageObjectRef = `${randomUUID()}.jpg`;
  const targetDir = resolve(process.cwd(), ".local", "property-images");
  await mkdir(targetDir, { recursive: true });
  await writeFile(resolve(targetDir, storageObjectRef), processed.data);

  const sha256 = createHash("sha256").update(processed.data).digest("hex");
  return {
    storageObjectRef,
    byteSize: processed.data.length,
    widthPx: processed.info.width,
    heightPx: processed.info.height,
    sha256,
  };
}

async function main() {
  const manifestRaw = await readFile(
    resolve(process.cwd(), "docs/ASSET-MANIFEST.json"),
    "utf8",
  );
  const manifest = JSON.parse(manifestRaw) as AssetManifest;
  const byCategory = (cat: string) =>
    manifest.assets.filter((a) => a.category === cat);

  const agentPortraits = byCategory("agent-portrait");
  const agencyCovers = byCategory("agency-cover");
  const projectCovers = [
    ...byCategory("project-cover"),
    ...byCategory("apartment-exterior"),
    ...byCategory("commercial-office").slice(0, 3),
  ];
  const locationImages = [
    ...byCategory("location-card"),
    ...byCategory("plot-land"),
    ...byCategory("house-exterior").slice(0, 5),
  ];
  const articleImages = [
    ...byCategory("article-cover"),
    ...byCategory("living-room").slice(0, 3),
    ...byCategory("commercial-office").slice(3, 6),
  ];

  const houseExteriors = byCategory("house-exterior");
  const aptExteriors = byCategory("apartment-exterior");
  const livingRooms = byCategory("living-room");
  const kitchens = byCategory("kitchen");
  const bedrooms = byCategory("bedroom");
  const bathBalconies = byCategory("bathroom-balcony");
  const commercialOffices = byCategory("commercial-office");
  const plotLands = byCategory("plot-land");

  const client = createClient({
    url: process.env.LOCAL_DATABASE_URL ?? "file:.local/dev.db",
  });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: resolve(process.cwd(), "drizzle") });
  const now = new Date().toISOString();

  async function upsertLocalEntry(input: {
    publicId: string;
    family:
      | "project"
      | "developer"
      | "marketer"
      | "agent"
      | "agency"
      | "editorial"
      | "author"
      | "location"
      | "information";
    slug: string;
    title: string;
    summary: string;
    body: string;
    metadata: Record<string, unknown>;
  }): Promise<number> {
    const existing = await db
      .select({ entryPk: localContentEntries.entryPk })
      .from(localContentEntries)
      .where(
        or(
          eq(localContentEntries.publicId, input.publicId),
          and(
            eq(localContentEntries.family, input.family),
            eq(localContentEntries.slug, input.slug),
          ),
        ),
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(localContentEntries)
        .set({
          family: input.family,
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          body: input.body,
          metadataJson: JSON.stringify(input.metadata),
          publicationState: "published",
          visibilityState: "public",
          syntheticData: 1,
          provenance: "synthetic",
          updatedAt: now,
        })
        .where(eq(localContentEntries.entryPk, existing[0].entryPk));
      return existing[0].entryPk;
    }

    const inserted = await db
      .insert(localContentEntries)
      .values({
        publicId: input.publicId,
        family: input.family,
        slug: input.slug,
        title: input.title,
        summary: input.summary,
        body: input.body,
        metadataJson: JSON.stringify(input.metadata),
        syntheticData: 1,
        provenance: "synthetic",
        publicationState: "published",
        visibilityState: "public",
        isIndexable: 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ entryPk: localContentEntries.entryPk });
    return inserted[0]!.entryPk;
  }

  async function ensureRelation(
    sourceEntryPk: number,
    targetEntryPk: number,
    relationType:
      | "related"
      | "parent"
      | "located_in"
      | "authored_by"
      | "associated_with",
  ) {
    await db
      .insert(localContentEntryRelations)
      .values({
        sourceEntryPk,
        targetEntryPk,
        relationType,
        sortOrder: 0,
        createdAt: now,
      })
      .onConflictDoNothing();
  }

  // 1. AGENCIES (6)
  const agencyDefs = [
    {
      publicId: "demo-agency-ppc-islamabad",
      slug: "pakistan-property-center-islamabad",
      title: "Pakistan Property Center — Islamabad",
      city: "Islamabad",
      demoAddress: "Suite 12, Jinnah Avenue, Blue Area, Islamabad (Demo Address)",
      demoPhone: "+92 51 0000 110 (Demo)",
      demoEmail: "islamabad.demo@ppc-example.invalid",
      establishedYear: 2016,
      tagline: "Residential, sector plots, and corporate advisory in Islamabad.",
      summary:
        "Fictional demonstration brokerage serving Islamabad sectors F-10, G-11, E-11, Blue Area, and DHA.",
    },
    {
      publicId: "demo-agency-margalla-crest",
      slug: "margalla-crest-realty",
      title: "Margalla Crest Realty",
      city: "Islamabad",
      demoAddress: "Plot 4, Markaz F-10, Islamabad (Demo Address)",
      demoPhone: "+92 51 0000 220 (Demo)",
      demoEmail: "desk.demo@margallacrest.invalid",
      establishedYear: 2019,
      tagline: "Curated family homes, farmhouses, and modern apartments.",
      summary:
        "Fictional demonstration agency focused on Margalla-facing sectors and Park View City.",
    },
    {
      publicId: "demo-agency-potohar-estate",
      slug: "potohar-estate-advisory",
      title: "Potohar Estate Advisory",
      city: "Rawalpindi",
      demoAddress: "Commercial Hub, Bahria Town Phase 7, Rawalpindi (Demo Address)",
      demoPhone: "+92 51 0000 330 (Demo)",
      demoEmail: "info.demo@potoharestate.invalid",
      establishedYear: 2018,
      tagline: "Twin Cities housing communities, plots, and commercial plazas.",
      summary:
        "Fictional demonstration agency covering Bahria Town, DHA Rawalpindi, and Capital Smart City.",
    },
    {
      publicId: "demo-agency-canal-view",
      slug: "canal-view-associates",
      title: "Canal View Associates",
      city: "Lahore",
      demoAddress: "Main Boulevard, Gulberg III, Lahore (Demo Address)",
      demoPhone: "+92 42 0000 440 (Demo)",
      demoEmail: "lahore.demo@canalview.invalid",
      establishedYear: 2015,
      tagline: "Gulberg commercial offices and DHA Lahore residential villas.",
      summary:
        "Fictional demonstration real estate office covering Gulberg, DHA Lahore, and Bahria Town Lahore.",
    },
    {
      publicId: "demo-agency-ravi-heritage",
      slug: "ravi-heritage-properties",
      title: "Ravi Heritage Properties",
      city: "Lahore",
      demoAddress: "Commercial Sector, DHA Phase 6, Lahore (Demo Address)",
      demoPhone: "+92 42 0000 550 (Demo)",
      demoEmail: "advisory.demo@raviheritage.invalid",
      establishedYear: 2020,
      tagline: "Modern residences, penthouses, and investment plots across Punjab.",
      summary:
        "Fictional demonstration agency serving Lahore, Faisalabad, and Multan.",
    },
    {
      publicId: "demo-agency-clifton-harbour",
      slug: "clifton-harbour-realty",
      title: "Clifton Harbour Realty",
      city: "Karachi",
      demoAddress: "26th Street, DHA Phase 5, Karachi (Demo Address)",
      demoPhone: "+92 21 0000 660 (Demo)",
      demoEmail: "karachi.demo@cliftonharbour.invalid",
      establishedYear: 2017,
      tagline: "Coastal apartments, corporate towers, and DHA Karachi homes.",
      summary:
        "Fictional demonstration brokerage covering Clifton, DHA Karachi, and Bahria Town Karachi.",
    },
  ];

  const agencyPks = new Map<string, number>();
  for (let i = 0; i < agencyDefs.length; i++) {
    const a = agencyDefs[i]!;
    const coverImage = agencyCovers[i % agencyCovers.length]?.publicPath ?? "";
    const pk = await upsertLocalEntry({
      publicId: a.publicId,
      family: "agency",
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      body: `${a.summary}\n\n${a.tagline}\n\nDemonstration Notice: This agency profile is fictional demonstration content created for marketplace testing. It does not represent a real business, license, or verified contact.`,
      metadata: {
        city: a.city,
        demoAddress: a.demoAddress,
        demoPhone: a.demoPhone,
        demoEmail: a.demoEmail,
        establishedYear: a.establishedYear,
        tagline: a.tagline,
        coverImage,
        isDemo: true,
      },
    });
    agencyPks.set(a.slug, pk);
  }

  // 2. AGENTS (12)
  const agentDefs = [
    {
      publicId: "demo-agent-tariq-mahmood",
      slug: "tariq-mahmood",
      title: "Tariq Mahmood",
      designation: "Senior Residential Advisor (Demo)",
      city: "Islamabad",
      areas: ["F-10", "G-11", "E-11"],
      agencySlug: "pakistan-property-center-islamabad",
      experienceYears: 9,
      specialization: "Family Houses & Sector Plots",
      demoPhone: "+92 300 0000101 (Demo)",
      demoEmail: "tariq.mahmood.demo@example.invalid",
    },
    {
      publicId: "demo-agent-ayesha-siddiqui",
      slug: "ayesha-siddiqui",
      title: "Ayesha Siddiqui",
      designation: "Commercial & Corporate Specialist (Demo)",
      city: "Islamabad",
      areas: ["Blue Area", "F-10", "Park View City"],
      agencySlug: "pakistan-property-center-islamabad",
      experienceYears: 7,
      specialization: "Offices, Retail & Mixed-Use",
      demoPhone: "+92 300 0000102 (Demo)",
      demoEmail: "ayesha.siddiqui.demo@example.invalid",
    },
    {
      publicId: "demo-agent-bilal-raza",
      slug: "bilal-raza",
      title: "Bilal Raza",
      designation: "Luxury Villas & Farmhouses Lead (Demo)",
      city: "Islamabad",
      areas: ["E-11", "Park View City", "DHA"],
      agencySlug: "margalla-crest-realty",
      experienceYears: 8,
      specialization: "Farmhouses & Kanal Homes",
      demoPhone: "+92 300 0000103 (Demo)",
      demoEmail: "bilal.raza.demo@example.invalid",
    },
    {
      publicId: "demo-agent-zainab-farooq",
      slug: "zainab-farooq",
      title: "Zainab Farooq",
      designation: "Apartments & Rentals Consultant (Demo)",
      city: "Islamabad",
      areas: ["G-11", "E-11", "F-10"],
      agencySlug: "margalla-crest-realty",
      experienceYears: 5,
      specialization: "Apartments, Flats & Rentals",
      demoPhone: "+92 300 0000104 (Demo)",
      demoEmail: "zainab.farooq.demo@example.invalid",
    },
    {
      publicId: "demo-agent-hamza-javed",
      slug: "hamza-javed",
      title: "Hamza Javed",
      designation: "Master-Planned Communities Advisor (Demo)",
      city: "Rawalpindi",
      areas: ["Bahria Town", "Capital Smart City", "DHA"],
      agencySlug: "potohar-estate-advisory",
      experienceYears: 6,
      specialization: "Residential & Commercial Plots",
      demoPhone: "+92 300 0000105 (Demo)",
      demoEmail: "hamza.javed.demo@example.invalid",
    },
    {
      publicId: "demo-agent-sana-qureshi",
      slug: "sana-qureshi",
      title: "Sana Qureshi",
      designation: "Twin Cities Residential Consultant (Demo)",
      city: "Rawalpindi",
      areas: ["Bahria Town", "DHA", "Peshawar"],
      agencySlug: "potohar-estate-advisory",
      experienceYears: 6,
      specialization: "10 Marla & 1 Kanal Homes",
      demoPhone: "+92 300 0000106 (Demo)",
      demoEmail: "sana.qureshi.demo@example.invalid",
    },
    {
      publicId: "demo-agent-usman-tariq",
      slug: "usman-tariq",
      title: "Usman Tariq",
      designation: "Principal Commercial Advisor (Demo)",
      city: "Lahore",
      areas: ["Gulberg", "DHA"],
      agencySlug: "canal-view-associates",
      experienceYears: 11,
      specialization: "Commercial Plazas & Corporate Offices",
      demoPhone: "+92 300 0000107 (Demo)",
      demoEmail: "usman.tariq.demo@example.invalid",
    },
    {
      publicId: "demo-agent-fatima-noor",
      slug: "fatima-noor",
      title: "Fatima Noor",
      designation: "Residential & Apartment Specialist (Demo)",
      city: "Lahore",
      areas: ["Gulberg", "Bahria Town", "DHA"],
      agencySlug: "canal-view-associates",
      experienceYears: 7,
      specialization: "Penthouses & Furnished Rentals",
      demoPhone: "+92 300 0000108 (Demo)",
      demoEmail: "fatima.noor.demo@example.invalid",
    },
    {
      publicId: "demo-agent-kamran-bukhari",
      slug: "kamran-bukhari",
      title: "Kamran Bukhari",
      designation: "Regional Investment Advisor (Demo)",
      city: "Lahore",
      areas: ["DHA", "Faisalabad", "Multan"],
      agencySlug: "ravi-heritage-properties",
      experienceYears: 10,
      specialization: "Multi-City Plots & Commercial",
      demoPhone: "+92 300 0000109 (Demo)",
      demoEmail: "kamran.bukhari.demo@example.invalid",
    },
    {
      publicId: "demo-agent-mahnoor-sheikh",
      slug: "mahnoor-sheikh",
      title: "Mahnoor Sheikh",
      designation: "Residential Portfolio Manager (Demo)",
      city: "Lahore",
      areas: ["DHA", "Gulberg", "Multan"],
      agencySlug: "ravi-heritage-properties",
      experienceYears: 5,
      specialization: "Modern Houses & Rentals",
      demoPhone: "+92 300 0000110 (Demo)",
      demoEmail: "mahnoor.sheikh.demo@example.invalid",
    },
    {
      publicId: "demo-agent-saad-alvi",
      slug: "saad-alvi",
      title: "Saad Alvi",
      designation: "Coastal & Corporate Property Advisor (Demo)",
      city: "Karachi",
      areas: ["DHA", "Bahria Town"],
      agencySlug: "clifton-harbour-realty",
      experienceYears: 9,
      specialization: "Sea-View Apartments & Offices",
      demoPhone: "+92 300 0000111 (Demo)",
      demoEmail: "saad.alvi.demo@example.invalid",
    },
    {
      publicId: "demo-agent-nadia-hussain",
      slug: "nadia-hussain",
      title: "Nadia Hussain",
      designation: "Luxury Residential & Leasing Lead (Demo)",
      city: "Karachi",
      areas: ["DHA", "Bahria Town"],
      agencySlug: "clifton-harbour-realty",
      experienceYears: 7,
      specialization: "Bungalows, Flats & Corporate Leases",
      demoPhone: "+92 300 0000112 (Demo)",
      demoEmail: "nadia.hussain.demo@example.invalid",
    },
  ];

  const agentPks = new Map<string, number>();
  for (let i = 0; i < agentDefs.length; i++) {
    const ag = agentDefs[i]!;
    const agencyDef = agencyDefs.find((x) => x.slug === ag.agencySlug)!;
    const portraitImage = agentPortraits[i % agentPortraits.length]?.publicPath ?? "";
    const pk = await upsertLocalEntry({
      publicId: ag.publicId,
      family: "agent",
      slug: ag.slug,
      title: ag.title,
      summary: `${ag.designation} · ${ag.city} · ${ag.specialization}`,
      body: `${ag.title} serves as a ${ag.designation} with ${agencyDef.title} in ${ag.city}, focusing on ${ag.areas.join(", ")}.\n\nDemonstration Notice: This profile is fictional demonstration content. No real person, license, or verification is represented.`,
      metadata: {
        designation: ag.designation,
        city: ag.city,
        areasOfOperation: ag.areas,
        demoPhone: ag.demoPhone,
        demoEmail: ag.demoEmail,
        experienceYears: ag.experienceYears,
        specialization: ag.specialization,
        portraitImage,
        agencySlug: agencyDef.slug,
        agencyTitle: agencyDef.title,
        isDemo: true,
      },
    });
    agentPks.set(ag.slug, pk);
    const agencyPk = agencyPks.get(ag.agencySlug);
    if (agencyPk) {
      await ensureRelation(pk, agencyPk, "associated_with");
      await ensureRelation(agencyPk, pk, "associated_with");
    }
  }

  // 3. LOCATIONS (16)
  const locationDefs = [
    { publicId: "demo-loc-islamabad", slug: "islamabad", title: "Islamabad", city: "Islamabad", area: null, type: "city", summary: "Capital city featuring planned sectors, Margalla views, and corporate hubs." },
    { publicId: "demo-loc-rawalpindi", slug: "rawalpindi", title: "Rawalpindi", city: "Rawalpindi", area: null, type: "city", summary: "Twin city offering established neighbourhoods and major master-planned communities." },
    { publicId: "demo-loc-lahore", slug: "lahore", title: "Lahore", city: "Lahore", area: null, type: "city", summary: "Cultural and commercial capital of Punjab with modern residential phases and Gulberg plazas." },
    { publicId: "demo-loc-karachi", slug: "karachi", title: "Karachi", city: "Karachi", area: null, type: "city", summary: "Pakistan's financial hub with coastal apartments, bungalows, and commercial towers." },
    { publicId: "demo-loc-faisalabad", slug: "faisalabad", title: "Faisalabad", city: "Faisalabad", area: null, type: "city", summary: "Industrial and commercial centre with growing residential communities." },
    { publicId: "demo-loc-multan", slug: "multan", title: "Multan", city: "Multan", area: null, type: "city", summary: "Southern Punjab's major city with modern gated housing and commercial boulevards." },
    { publicId: "demo-loc-peshawar", slug: "peshawar", title: "Peshawar", city: "Peshawar", area: null, type: "city", summary: "Historic gateway city with modern residential enclaves and commercial centres." },
    { publicId: "demo-loc-dha", slug: "dha", title: "DHA", city: "Islamabad", area: "DHA", type: "area", summary: "Planned Defence Housing communities across Islamabad, Lahore, and Karachi." },
    { publicId: "demo-loc-bahria-town", slug: "bahria-town", title: "Bahria Town", city: "Rawalpindi", area: "Bahria Town", type: "area", summary: "Master-planned residential and commercial phases across Rawalpindi, Lahore, and Karachi." },
    { publicId: "demo-loc-g-11", slug: "g-11", title: "G-11", city: "Islamabad", area: "G-11", type: "area", summary: "Central Islamabad sector known for apartments, family homes, and Markaz access." },
    { publicId: "demo-loc-f-10", slug: "f-10", title: "F-10", city: "Islamabad", area: "F-10", type: "area", summary: "Established Islamabad residential sector with parks, schools, and F-10 Markaz." },
    { publicId: "demo-loc-e-11", slug: "e-11", title: "E-11", city: "Islamabad", area: "E-11", type: "area", summary: "Margalla-foothills sector featuring high-rise apartments and spacious homes." },
    { publicId: "demo-loc-blue-area", slug: "blue-area", title: "Blue Area", city: "Islamabad", area: "Blue Area", type: "area", summary: "Islamabad's primary commercial corridor along Jinnah Avenue for offices and retail." },
    { publicId: "demo-loc-gulberg", slug: "gulberg", title: "Gulberg", city: "Lahore", area: "Gulberg", type: "area", summary: "Lahore's premier commercial, corporate, and upscale apartment district." },
    { publicId: "demo-loc-park-view-city", slug: "park-view-city", title: "Park View City", city: "Islamabad", area: "Park View City", type: "area", summary: "Scenic hill-view residential and commercial community near Malot Road, Islamabad." },
    { publicId: "demo-loc-capital-smart-city", slug: "capital-smart-city", title: "Capital Smart City", city: "Rawalpindi", area: "Capital Smart City", type: "area", summary: "Modern planned housing community near the M-2 Motorway corridor." },
  ];

  const locationPks = new Map<string, number>();
  for (let i = 0; i < locationDefs.length; i++) {
    const loc = locationDefs[i]!;
    const coverImage = locationImages[i % locationImages.length]?.publicPath ?? "";
    const pk = await upsertLocalEntry({
      publicId: loc.publicId,
      family: "location",
      slug: loc.slug,
      title: loc.title,
      summary: loc.summary,
      body: `${loc.summary}\n\nExplore demonstration residential, commercial, and plot listings in ${loc.title}. All listings and project showcases are fictional demonstration content.`,
      metadata: {
        city: loc.city,
        area: loc.area,
        locationType: loc.type,
        coverImage,
        highlights: [
          `Access to ${loc.city} road networks`,
          "Residential & commercial demonstration listings",
          "Connected to sample projects and local advisors",
        ],
        isDemo: true,
      },
    });
    locationPks.set(loc.slug, pk);
  }

  // 4. PROJECTS (10)
  const projectDefs = [
    {
      publicId: "demo-proj-margalla-residences",
      slug: "margalla-view-residences",
      title: "Margalla View Residences",
      city: "Islamabad",
      area: "E-11",
      projectCategory: "Apartment Project",
      propertyTypes: ["Apartment", "Penthouse"],
      demoPriceRange: "PKR 2.2 Cr – 6.8 Cr (Demo)",
      sampleStatus: "Showcase — Under Planning (Demo)",
      agencySlug: "pakistan-property-center-islamabad",
      summary: "Contemporary mid-rise apartment complex overlooking the Margalla foothills in E-11.",
    },
    {
      publicId: "demo-proj-jinnah-corporate-tower",
      slug: "jinnah-corporate-tower",
      title: "Jinnah Corporate Tower",
      city: "Islamabad",
      area: "Blue Area",
      projectCategory: "Commercial Development",
      propertyTypes: ["Office", "Shop"],
      demoPriceRange: "PKR 1.8 Cr – 14.5 Cr (Demo)",
      sampleStatus: "Showcase — Active Leasing & Sales (Demo)",
      agencySlug: "pakistan-property-center-islamabad",
      summary: "Grade-A commercial office and retail plaza concept in Blue Area, Islamabad.",
    },
    {
      publicId: "demo-proj-cedar-garden-villas",
      slug: "cedar-garden-villas",
      title: "Cedar Garden Villas",
      city: "Islamabad",
      area: "Park View City",
      projectCategory: "Residential Development",
      propertyTypes: ["House", "Residential Plot"],
      demoPriceRange: "PKR 3.5 Cr – 9.2 Cr (Demo)",
      sampleStatus: "Showcase — Phase 1 Demo",
      agencySlug: "margalla-crest-realty",
      summary: "Landscaped residential enclave featuring 10 Marla and 1 Kanal modern villas.",
    },
    {
      publicId: "demo-proj-potohar-smart-enclave",
      slug: "potohar-smart-enclave",
      title: "Potohar Smart Enclave",
      city: "Rawalpindi",
      area: "Capital Smart City",
      projectCategory: "Housing Community",
      propertyTypes: ["Residential Plot", "House"],
      demoPriceRange: "PKR 65 Lac – 3.8 Cr (Demo)",
      sampleStatus: "Showcase — Masterplan Demo",
      agencySlug: "potohar-estate-advisory",
      summary: "Planned residential community with underground utilities and green parks.",
    },
    {
      publicId: "demo-proj-bahria-boulevard-square",
      slug: "bahria-boulevard-square",
      title: "Bahria Boulevard Square",
      city: "Rawalpindi",
      area: "Bahria Town",
      projectCategory: "Mixed-Use Development",
      propertyTypes: ["Shop", "Office", "Apartment"],
      demoPriceRange: "PKR 1.1 Cr – 5.4 Cr (Demo)",
      sampleStatus: "Showcase — Mixed-Use Demo",
      agencySlug: "potohar-estate-advisory",
      summary: "Retail ground floors paired with corporate suites and urban apartments.",
    },
    {
      publicId: "demo-proj-gulberg-galleria",
      slug: "gulberg-galleria-suites",
      title: "Gulberg Galleria Suites",
      city: "Lahore",
      area: "Gulberg",
      projectCategory: "Mixed-Use Development",
      propertyTypes: ["Apartment", "Penthouse", "Office"],
      demoPriceRange: "PKR 2.9 Cr – 11.0 Cr (Demo)",
      sampleStatus: "Showcase — Urban Suites Demo",
      agencySlug: "canal-view-associates",
      summary: "Mixed-use residential suites and executive offices off Main Boulevard Gulberg.",
    },
    {
      publicId: "demo-proj-dha-canal-residences",
      slug: "dha-canal-residences",
      title: "DHA Canal Residences",
      city: "Lahore",
      area: "DHA",
      projectCategory: "Residential Development",
      propertyTypes: ["House", "Residential Plot"],
      demoPriceRange: "PKR 4.2 Cr – 16.5 Cr (Demo)",
      sampleStatus: "Showcase — Ready Demo",
      agencySlug: "ravi-heritage-properties",
      summary: "Modern family homes and residential plots in a quiet DHA Lahore sector.",
    },
    {
      publicId: "demo-proj-clifton-horizon-towers",
      slug: "clifton-horizon-towers",
      title: "Clifton Horizon Towers",
      city: "Karachi",
      area: "DHA",
      projectCategory: "Apartment Project",
      propertyTypes: ["Apartment", "Penthouse"],
      demoPriceRange: "PKR 3.1 Cr – 12.5 Cr (Demo)",
      sampleStatus: "Showcase — Coastal Tower Demo",
      agencySlug: "clifton-harbour-realty",
      summary: "High-rise residential towers with sea-breeze balconies and podium parking.",
    },
    {
      publicId: "demo-proj-lyallpur-business-hub",
      slug: "lyallpur-business-hub",
      title: "Lyallpur Business Hub",
      city: "Faisalabad",
      area: "Faisalabad",
      projectCategory: "Commercial Development",
      propertyTypes: ["Office", "Shop", "Commercial Building"],
      demoPriceRange: "PKR 1.4 Cr – 8.5 Cr (Demo)",
      sampleStatus: "Showcase — Commercial Demo",
      agencySlug: "ravi-heritage-properties",
      summary: "Central commercial plaza designed for textile, corporate, and retail showrooms.",
    },
    {
      publicId: "demo-proj-chenab-greens",
      slug: "chenab-greens-community",
      title: "Chenab Greens Community",
      city: "Multan",
      area: "Multan",
      projectCategory: "Housing Community",
      propertyTypes: ["House", "Residential Plot"],
      demoPriceRange: "PKR 75 Lac – 4.5 Cr (Demo)",
      sampleStatus: "Showcase — Community Demo",
      agencySlug: "ravi-heritage-properties",
      summary: "Tree-lined residential blocks and family parks in southern Punjab.",
    },
  ];

  const projectPks = new Map<string, number>();
  for (let i = 0; i < projectDefs.length; i++) {
    const p = projectDefs[i]!;
    const coverImage = projectCovers[i % projectCovers.length]?.publicPath ?? "";
    const galleryImages = [
      coverImage,
      livingRooms[i % livingRooms.length]?.publicPath ?? coverImage,
      kitchens[i % kitchens.length]?.publicPath ?? coverImage,
      commercialOffices[i % commercialOffices.length]?.publicPath ?? coverImage,
    ];
    const pk = await upsertLocalEntry({
      publicId: p.publicId,
      family: "project",
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      body: `${p.summary}\n\nProject Category: ${p.projectCategory}\nLocation: ${p.area}, ${p.city}\nSample Price Range: ${p.demoPriceRange}\n\nDemonstration Notice: This project is fictional demonstration content. No real-world NOC approvals, developer credentials, construction progress, or completion guarantees are represented.`,
      metadata: {
        city: p.city,
        area: p.area,
        projectCategory: p.projectCategory,
        propertyTypes: p.propertyTypes,
        demoPriceRange: p.demoPriceRange,
        sampleStatus: p.sampleStatus,
        agencySlug: p.agencySlug,
        coverImage,
        galleryImages,
        isDemo: true,
      },
    });
    projectPks.set(p.slug, pk);
    const agencyPk = agencyPks.get(p.agencySlug);
    if (agencyPk) await ensureRelation(pk, agencyPk, "associated_with");
    const locSlug = p.area.toLowerCase().replace(/\s+/g, "-");
    const locPk = locationPks.get(locSlug) ?? locationPks.get(p.city.toLowerCase());
    if (locPk) await ensureRelation(pk, locPk, "located_in");
  }

  // 5. ARTICLES (10)
  const articleDefs = [
    {
      publicId: "demo-art-buying-islamabad",
      slug: "buying-property-in-islamabad",
      title: "Buying Property in Islamabad: Key Sectors and Considerations",
      category: "City Guide",
      readingTime: "6 min read",
      summary: "An overview of CDA sectors, private housing communities, and practical buyer checks in Islamabad.",
      body: "Islamabad offers a structured mix of CDA-planned sectors such as F-10, G-11, and E-11 alongside newer communities like Park View City and DHA Islamabad.\n\nWhen evaluating a residential or commercial property, buyers typically compare commute access via Kashmir Highway and Margalla Avenue, utility availability, and sector Markaz proximity.\n\nDemonstration Notice: This editorial article is fictional demonstration content for interface testing and does not constitute legal or financial advice.",
    },
    {
      publicId: "demo-art-buying-process-pakistan",
      slug: "property-buying-process-in-pakistan",
      title: "Step-by-Step Property Buying Process in Pakistan",
      category: "Buying Guide",
      readingTime: "7 min read",
      summary: "From initial shortlisting and token money to bayana agreement and final transfer.",
      body: "Purchasing property in Pakistan generally moves through four stages: shortlisting and physical inspection, verifying title documents, signing a token/bayana agreement with clear timelines, and completing the transfer or registry.\n\nKeeping written receipts for every payment and verifying the seller's original allotment or fard record helps prevent disputes.\n\nDemonstration Notice: This article is fictional demonstration content and not legal advice.",
    },
    {
      publicId: "demo-art-property-investment",
      slug: "understanding-property-investment",
      title: "Understanding Property Investment Fundamentals",
      category: "Investment Basics",
      readingTime: "5 min read",
      summary: "Balancing rental yield, holding horizon, liquidity, and infrastructure growth.",
      body: "Real estate decisions generally balance two goals: steady rental income from built units or long-term capital appreciation from developing land.\n\nBefore committing capital, consider transaction costs, maintenance expenses, and how quickly an asset can be leased or resold in its local market.\n\nDemonstration Notice: Fictional demonstration content; no market forecasts or financial statistics are claimed.",
    },
    {
      publicId: "demo-art-apartment-buying-guide",
      slug: "apartment-buying-guide",
      title: "Apartment Buying Guide for Pakistani Cities",
      category: "Homes & Living",
      readingTime: "6 min read",
      summary: "What to inspect in high-rise apartments: backup power, parking, elevators, and monthly dues.",
      body: "Apartment living in Islamabad, Lahore, and Karachi has grown rapidly due to security, maintenance convenience, and central locations.\n\nKey items to check include dedicated basement parking, standby generator coverage, elevator maintenance, water supply, and monthly building management charges.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-residential-plots",
      slug: "choosing-residential-plots",
      title: "Residential Plots: Evaluating Orientation, Level, and Access",
      category: "Plots & Land",
      readingTime: "5 min read",
      summary: "How plot dimensions, street width, corner access, and ground level affect construction.",
      body: "Not all residential plots of the same Marla or Kanal size carry identical construction costs. Filled land, steep slopes, or narrow approach streets can increase foundation and logistics budgets.\n\nCorner plots, park-facing plots, and plots on 40-foot or wider streets often provide better natural light and parking flexibility.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-rental-considerations",
      slug: "rental-property-considerations",
      title: "Rental Property Considerations for Tenants and Landlords",
      category: "Rentals",
      readingTime: "5 min read",
      summary: "Written tenancy agreements, security deposits, utility meters, and maintenance clauses.",
      body: "A clear written tenancy agreement protects both landlord and tenant by specifying monthly rent, annual escalation terms, security deposit refund conditions, and responsibility for major vs minor repairs.\n\nRecording electricity and gas meter readings on move-in day avoids billing confusion later.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-islamabad-neighbourhoods",
      slug: "islamabad-neighbourhood-guides",
      title: "Islamabad Neighbourhood Guides: F-10, G-11, E-11, and Blue Area",
      category: "Neighbourhoods",
      readingTime: "6 min read",
      summary: "Comparing lifestyle, housing stock, and commercial hubs across four popular Islamabad areas.",
      body: "F-10 is prized for mature trees, Fatima Jinnah Park proximity, and spacious family homes. G-11 offers a mix of apartments and 10 Marla houses with busy local markets. E-11 sits right against the Margalla foothills with high-rise living, while Blue Area anchors corporate offices and retail.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-commercial-basics",
      slug: "commercial-property-basics",
      title: "Commercial Property Basics: Offices, Shops, and Plazas",
      category: "Commercial",
      readingTime: "6 min read",
      summary: "Footfall, frontage, parking ratios, and tenant mix in Pakistani commercial real estate.",
      body: "Commercial spaces succeed when accessibility matches tenant needs. Ground-floor retail shops depend on street frontage and customer parking, whereas corporate offices prioritize elevator capacity, fiber connectivity, and central business district prestige.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-property-documentation",
      slug: "property-documentation-in-pakistan",
      title: "Property Documentation: Fard, Allotment Letters, and Sale Deeds",
      category: "Documentation",
      readingTime: "7 min read",
      summary: "Understanding common ownership documents across housing authorities and revenue records.",
      body: "Depending on whether a property sits in a CDA sector, a private housing society, or a municipal area, ownership may be evidenced by an Allotment/Transfer Letter, a Registered Sale Deed (Registry), or a Fard-e-Malkiat.\n\nAlways verify records directly at the relevant authority's transfer office.\n\nDemonstration Notice: Fictional demonstration article.",
    },
    {
      publicId: "demo-art-buying-checklist",
      slug: "property-buying-checklist",
      title: "Property Buying Checklist Before Making an Offer",
      category: "Checklists",
      readingTime: "4 min read",
      summary: "A practical pre-offer checklist covering physical condition, utilities, and paperwork.",
      body: "Before placing a token or signing an offer: 1) Inspect dampness, plumbing, and electrical panels; 2) Confirm active electricity, gas, and water meters; 3) Verify seller CNIC and ownership record; 4) Confirm all society/authority dues are cleared.\n\nDemonstration Notice: Fictional demonstration article.",
    },
  ];

  for (let i = 0; i < articleDefs.length; i++) {
    const art = articleDefs[i]!;
    const coverImage = articleImages[i % articleImages.length]?.publicPath ?? "";
    await upsertLocalEntry({
      publicId: art.publicId,
      family: "editorial",
      slug: art.slug,
      title: art.title,
      summary: art.summary,
      body: art.body,
      metadata: {
        category: art.category,
        publishedDateLabel: "Demo Edition · December 2026",
        readingTime: art.readingTime,
        authorName: "Marketplace Editorial Desk (Demo)",
        coverImage,
        isDemo: true,
      },
    });
  }

  // 6. PROPERTIES (72 total: 32 residential sale, 16 commercial, 12 plots, 12 rentals)
  interface PropertySpec {
    publicId: string;
    title: string;
    purpose: "For Sale" | "For Rent";
    propertyType: "House" | "Apartment" | "Plot" | "Commercial";
    category:
      | "House"
      | "Apartment"
      | "Flat"
      | "Penthouse"
      | "Farmhouse"
      | "Residential Plot"
      | "Commercial Plot"
      | "Shop"
      | "Office"
      | "Commercial Building";
    cityKey: string;
    areaKey: string;
    demoAddress: string;
    pricePkr: number;
    areaSize: string;
    areaUnit: "Marla" | "Kanal" | "Sq Ft" | "Sq Yd";
    bedrooms: number | null;
    bathrooms: number | null;
    features: string[];
    description: string;
    agentSlug: string;
    agencySlug: string;
    projectSlug: string | null;
    locationSlug: string;
    imagePaths: string[];
  }

  const propSpecs: PropertySpec[] = [];

  // Helper to pick distinct image sets per property
  const pickResImages = (idx: number, isApt: boolean): string[] => {
    const ext = isApt
      ? aptExteriors[idx % aptExteriors.length]!.publicPath
      : houseExteriors[idx % houseExteriors.length]!.publicPath;
    const liv = livingRooms[idx % livingRooms.length]!.publicPath;
    const kit = kitchens[idx % kitchens.length]!.publicPath;
    const bed = bedrooms[idx % bedrooms.length]!.publicPath;
    const bath = bathBalconies[idx % bathBalconies.length]!.publicPath;
    return [ext, liv, kit, bed, bath];
  };

  const pickCommImages = (idx: number): string[] => {
    const c1 = commercialOffices[idx % commercialOffices.length]!.publicPath;
    const c2 = commercialOffices[(idx + 5) % commercialOffices.length]!.publicPath;
    const c3 = commercialOffices[(idx + 11) % commercialOffices.length]!.publicPath;
    const c4 = bathBalconies[idx % bathBalconies.length]!.publicPath;
    return [c1, c2, c3, c4];
  };

  const pickPlotImages = (idx: number): string[] => {
    const p1 = plotLands[idx % plotLands.length]!.publicPath;
    const p2 = plotLands[(idx + 2) % plotLands.length]!.publicPath;
    const p3 = plotLands[(idx + 4) % plotLands.length]!.publicPath;
    const p4 = locationImages[idx % locationImages.length]!.publicPath;
    return [p1, p2, p3, p4];
  };

  // 32 Residential For Sale
  const resTemplates: Array<{
    title: string;
    cat: PropertySpec["category"];
    ptype: "House" | "Apartment";
    city: string;
    area: string;
    locSlug: string;
    price: number;
    size: string;
    unit: PropertySpec["areaUnit"];
    beds: number;
    baths: number;
    agent: string;
    agency: string;
    project: string | null;
  }> = [
    { title: "1 Kanal Contemporary Family House in F-10", cat: "House", ptype: "House", city: "Islamabad", area: "F-10", locSlug: "f-10", price: 115000000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "10 Marla Designer Residence in G-11/3", cat: "House", ptype: "House", city: "Islamabad", area: "G-11", locSlug: "g-11", price: 62000000, size: "10", unit: "Marla", beds: 4, baths: 5, agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "Margalla-Facing 3-Bed Apartment in E-11", cat: "Apartment", ptype: "Apartment", city: "Islamabad", area: "E-11", locSlug: "e-11", price: 34500000, size: "2,150", unit: "Sq Ft", beds: 3, baths: 3, agent: "zainab-farooq", agency: "margalla-crest-realty", project: "margalla-view-residences" },
    { title: "Skyline Penthouse Suite in Margalla View", cat: "Penthouse", ptype: "Apartment", city: "Islamabad", area: "E-11", locSlug: "e-11", price: 68000000, size: "3,600", unit: "Sq Ft", beds: 4, baths: 4, agent: "zainab-farooq", agency: "margalla-crest-realty", project: "margalla-view-residences" },
    { title: "10 Marla Modern Villa in Park View City", cat: "House", ptype: "House", city: "Islamabad", area: "Park View City", locSlug: "park-view-city", price: 48500000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "bilal-raza", agency: "margalla-crest-realty", project: "cedar-garden-villas" },
    { title: "4 Kanal Landscaped Farmhouse near Chak Shahzad", cat: "Farmhouse", ptype: "House", city: "Islamabad", area: "Park View City", locSlug: "park-view-city", price: 185000000, size: "4", unit: "Kanal", beds: 6, baths: 7, agent: "bilal-raza", agency: "margalla-crest-realty", project: null },
    { title: "1 Kanal Double-Unit House in DHA Phase 2", cat: "House", ptype: "House", city: "Islamabad", area: "DHA", locSlug: "dha", price: 98000000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "2-Bedroom Corner Flat in G-11 Markaz", cat: "Flat", ptype: "Apartment", city: "Islamabad", area: "G-11", locSlug: "g-11", price: 21500000, size: "1,380", unit: "Sq Ft", beds: 2, baths: 2, agent: "zainab-farooq", agency: "margalla-crest-realty", project: null },
    { title: "10 Marla Corner House in Bahria Town Phase 7", cat: "House", ptype: "House", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 44000000, size: "10", unit: "Marla", beds: 4, baths: 5, agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "7 Marla Brand-New Home in Bahria Town Phase 8", cat: "House", ptype: "House", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 31000000, size: "7", unit: "Marla", beds: 3, baths: 4, agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "1 Kanal Executive Villa in DHA Rawalpindi", cat: "House", ptype: "House", city: "Rawalpindi", area: "DHA", locSlug: "dha", price: 89000000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "hamza-javed", agency: "potohar-estate-advisory", project: null },
    { title: "2-Bed Urban Apartment in Bahria Boulevard Square", cat: "Apartment", ptype: "Apartment", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 19500000, size: "1,290", unit: "Sq Ft", beds: 2, baths: 2, agent: "hamza-javed", agency: "potohar-estate-advisory", project: "bahria-boulevard-square" },
    { title: "5 Marla Smart Home in Capital Smart City", cat: "House", ptype: "House", city: "Rawalpindi", area: "Capital Smart City", locSlug: "capital-smart-city", price: 24500000, size: "5", unit: "Marla", beds: 3, baths: 3, agent: "hamza-javed", agency: "potohar-estate-advisory", project: "potohar-smart-enclave" },
    { title: "1 Kanal Modern Bungalow in DHA Phase 6 Lahore", cat: "House", ptype: "House", city: "Lahore", area: "DHA", locSlug: "dha", price: 125000000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: "dha-canal-residences" },
    { title: "10 Marla Contemporary House in DHA Phase 8", cat: "House", ptype: "House", city: "Lahore", area: "DHA", locSlug: "dha", price: 68000000, size: "10", unit: "Marla", beds: 4, baths: 5, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: "dha-canal-residences" },
    { title: "Luxury 3-Bed Suite in Gulberg Galleria", cat: "Apartment", ptype: "Apartment", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 54000000, size: "2,400", unit: "Sq Ft", beds: 3, baths: 4, agent: "fatima-noor", agency: "canal-view-associates", project: "gulberg-galleria-suites" },
    { title: "Duplex Penthouse in Gulberg III Lahore", cat: "Penthouse", ptype: "Apartment", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 110000000, size: "4,200", unit: "Sq Ft", beds: 4, baths: 5, agent: "fatima-noor", agency: "canal-view-associates", project: "gulberg-galleria-suites" },
    { title: "10 Marla Spanish-Elevation Home in Bahria Lahore", cat: "House", ptype: "House", city: "Lahore", area: "Bahria Town", locSlug: "bahria-town", price: 46000000, size: "10", unit: "Marla", beds: 4, baths: 5, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: null },
    { title: "2 Kanal Estate Farmhouse on Bedian Road", cat: "Farmhouse", ptype: "House", city: "Lahore", area: "DHA", locSlug: "dha", price: 165000000, size: "2", unit: "Kanal", beds: 5, baths: 6, agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "500 Sq Yd Modern Bungalow in DHA Phase 6 Karachi", cat: "House", ptype: "House", city: "Karachi", area: "DHA", locSlug: "dha", price: 155000000, size: "500", unit: "Sq Yd", beds: 5, baths: 6, agent: "nadia-hussain", agency: "clifton-harbour-realty", project: null },
    { title: "300 Sq Yd Renovated Residence in DHA Phase 5", cat: "House", ptype: "House", city: "Karachi", area: "DHA", locSlug: "dha", price: 94000000, size: "300", unit: "Sq Yd", beds: 4, baths: 4, agent: "nadia-hussain", agency: "clifton-harbour-realty", project: null },
    { title: "Sea-Breeze 3-Bed Apartment in Clifton Horizon", cat: "Apartment", ptype: "Apartment", city: "Karachi", area: "DHA", locSlug: "dha", price: 58000000, size: "2,300", unit: "Sq Ft", beds: 3, baths: 3, agent: "saad-alvi", agency: "clifton-harbour-realty", project: "clifton-horizon-towers" },
    { title: "Sky-Terrace Penthouse in Clifton Horizon", cat: "Penthouse", ptype: "Apartment", city: "Karachi", area: "DHA", locSlug: "dha", price: 122000000, size: "4,400", unit: "Sq Ft", beds: 4, baths: 5, agent: "saad-alvi", agency: "clifton-harbour-realty", project: "clifton-horizon-towers" },
    { title: "250 Sq Yd Family Villa in Bahria Town Karachi", cat: "House", ptype: "House", city: "Karachi", area: "Bahria Town", locSlug: "bahria-town", price: 32500000, size: "250", unit: "Sq Yd", beds: 4, baths: 4, agent: "nadia-hussain", agency: "clifton-harbour-realty", project: null },
    { title: "2-Bedroom Flat near Clifton Block 4", cat: "Flat", ptype: "Apartment", city: "Karachi", area: "DHA", locSlug: "dha", price: 27500000, size: "1,450", unit: "Sq Ft", beds: 2, baths: 2, agent: "saad-alvi", agency: "clifton-harbour-realty", project: null },
    { title: "10 Marla Family Home near Canal Road Faisalabad", cat: "House", ptype: "House", city: "Faisalabad", area: "Faisalabad", locSlug: "faisalabad", price: 38000000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "1 Kanal Classic House in Peoples Colony Faisalabad", cat: "House", ptype: "House", city: "Faisalabad", area: "Faisalabad", locSlug: "faisalabad", price: 74000000, size: "1", unit: "Kanal", beds: 5, baths: 5, agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "10 Marla Modern Residence in Chenab Greens Multan", cat: "House", ptype: "House", city: "Multan", area: "Multan", locSlug: "multan", price: 36500000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: "chenab-greens-community" },
    { title: "1 Kanal Courtyard Villa in DHA Multan", cat: "House", ptype: "House", city: "Multan", area: "DHA", locSlug: "dha", price: 59000000, size: "1", unit: "Kanal", beds: 5, baths: 5, agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "10 Marla Double-Storey House in Hayatabad", cat: "House", ptype: "House", city: "Peshawar", area: "Peshawar", locSlug: "peshawar", price: 49500000, size: "10", unit: "Marla", beds: 4, baths: 5, agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "1 Kanal Guest-Wing Residence in University Town", cat: "House", ptype: "House", city: "Peshawar", area: "Peshawar", locSlug: "peshawar", price: 88000000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "2-Bedroom Serviced Flat in F-10 Islamabad", cat: "Flat", ptype: "Apartment", city: "Islamabad", area: "F-10", locSlug: "f-10", price: 29500000, size: "1,520", unit: "Sq Ft", beds: 2, baths: 2, agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
  ];

  resTemplates.forEach((t, i) => {
    const isApt = t.ptype === "Apartment";
    propSpecs.push({
      publicId: `demo-pk-res-${String(i + 1).padStart(3, "0")}`,
      title: t.title,
      purpose: "For Sale",
      propertyType: t.ptype,
      category: t.cat,
      cityKey: t.city,
      areaKey: t.area,
      demoAddress: `Street ${10 + i}, ${t.area}, ${t.city} (Demo Address)`,
      pricePkr: t.price,
      areaSize: t.size,
      areaUnit: t.unit,
      bedrooms: t.beds,
      bathrooms: t.baths,
      features: isApt
        ? ["Standby Generator", "Dedicated Parking", "24/7 Security", "High-Speed Elevators", "Balcony"]
        : ["Double-Glazed Windows", "Servant Quarter", "Car Porch", "24/7 Security", "Landscaped Lawn"],
      description: `Demonstration residential listing: ${t.title} located in ${t.area}, ${t.city}. Features ${t.beds} bedrooms, ${t.baths} bathrooms, and ${t.size} ${t.unit} layout. All prices, addresses, and availability are fictional demonstration content.`,
      agentSlug: t.agent,
      agencySlug: t.agency,
      projectSlug: t.project,
      locationSlug: t.locSlug,
      imagePaths: pickResImages(i, isApt),
    });
  });

  // 16 Commercial Properties
  const commTemplates: Array<{
    title: string;
    cat: "Shop" | "Office" | "Commercial Building";
    purpose: "For Sale" | "For Rent";
    city: string;
    area: string;
    locSlug: string;
    price: number;
    size: string;
    unit: PropertySpec["areaUnit"];
    agent: string;
    agency: string;
    project: string | null;
  }> = [
    { title: "Executive Corporate Office Floor in Blue Area", cat: "Office", purpose: "For Sale", city: "Islamabad", area: "Blue Area", locSlug: "blue-area", price: 145000000, size: "4,800", unit: "Sq Ft", agent: "ayesha-siddiqui", agency: "pakistan-property-center-islamabad", project: "jinnah-corporate-tower" },
    { title: "Ground-Floor Retail Shop in Blue Area Plaza", cat: "Shop", purpose: "For Sale", city: "Islamabad", area: "Blue Area", locSlug: "blue-area", price: 42000000, size: "850", unit: "Sq Ft", agent: "ayesha-siddiqui", agency: "pakistan-property-center-islamabad", project: "jinnah-corporate-tower" },
    { title: "Corner Commercial Building in F-10 Markaz", cat: "Commercial Building", purpose: "For Sale", city: "Islamabad", area: "F-10", locSlug: "f-10", price: 320000000, size: "12", unit: "Marla", agent: "ayesha-siddiqui", agency: "pakistan-property-center-islamabad", project: null },
    { title: "IT & Consulting Office Suite in G-11 Markaz", cat: "Office", purpose: "For Sale", city: "Islamabad", area: "G-11", locSlug: "g-11", price: 28000000, size: "1,400", unit: "Sq Ft", agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "Showroom Shop in Bahria Boulevard Square", cat: "Shop", purpose: "For Sale", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 36000000, size: "950", unit: "Sq Ft", agent: "hamza-javed", agency: "potohar-estate-advisory", project: "bahria-boulevard-square" },
    { title: "6-Storey Commercial Plaza in Bahria Phase 7", cat: "Commercial Building", purpose: "For Sale", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 210000000, size: "10", unit: "Marla", agent: "hamza-javed", agency: "potohar-estate-advisory", project: null },
    { title: "Corporate Office Suite on Main Boulevard Gulberg", cat: "Office", purpose: "For Sale", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 78000000, size: "2,600", unit: "Sq Ft", agent: "usman-tariq", agency: "canal-view-associates", project: "gulberg-galleria-suites" },
    { title: "Flagship Retail Showroom in Gulberg III", cat: "Shop", purpose: "For Sale", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 92000000, size: "1,900", unit: "Sq Ft", agent: "usman-tariq", agency: "canal-view-associates", project: null },
    { title: "8 Marla Commercial Building in DHA Phase 5 Lahore", cat: "Commercial Building", purpose: "For Sale", city: "Lahore", area: "DHA", locSlug: "dha", price: 195000000, size: "8", unit: "Marla", agent: "usman-tariq", agency: "canal-view-associates", project: null },
    { title: "Sea-Facing Corporate Office in Clifton Block 2", cat: "Office", purpose: "For Sale", city: "Karachi", area: "DHA", locSlug: "dha", price: 86000000, size: "3,100", unit: "Sq Ft", agent: "saad-alvi", agency: "clifton-harbour-realty", project: null },
    { title: "Retail Boutique Unit in DHA Phase 6 Karachi", cat: "Shop", purpose: "For Sale", city: "Karachi", area: "DHA", locSlug: "dha", price: 49000000, size: "1,100", unit: "Sq Ft", agent: "saad-alvi", agency: "clifton-harbour-realty", project: null },
    { title: "Commercial Tower Floor in Lyallpur Business Hub", cat: "Office", purpose: "For Sale", city: "Faisalabad", area: "Faisalabad", locSlug: "faisalabad", price: 41000000, size: "2,200", unit: "Sq Ft", agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: "lyallpur-business-hub" },
    { title: "Main Road Retail Shop in Lyallpur Business Hub", cat: "Shop", purpose: "For Sale", city: "Faisalabad", area: "Faisalabad", locSlug: "faisalabad", price: 24000000, size: "720", unit: "Sq Ft", agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: "lyallpur-business-hub" },
    { title: "4 Marla Commercial Plaza in Multan Cantt", cat: "Commercial Building", purpose: "For Sale", city: "Multan", area: "Multan", locSlug: "multan", price: 72000000, size: "4", unit: "Marla", agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "Corporate Office Space in University Road Peshawar", cat: "Office", purpose: "For Sale", city: "Peshawar", area: "Peshawar", locSlug: "peshawar", price: 33000000, size: "1,650", unit: "Sq Ft", agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "Main Boulevard Shop in Park View City", cat: "Shop", purpose: "For Sale", city: "Islamabad", area: "Park View City", locSlug: "park-view-city", price: 31500000, size: "780", unit: "Sq Ft", agent: "bilal-raza", agency: "margalla-crest-realty", project: null },
  ];

  commTemplates.forEach((t, i) => {
    propSpecs.push({
      publicId: `demo-pk-comm-${String(i + 1).padStart(3, "0")}`,
      title: t.title,
      purpose: t.purpose,
      propertyType: "Commercial",
      category: t.cat,
      cityKey: t.city,
      areaKey: t.area,
      demoAddress: `Commercial Plot ${20 + i}, ${t.area}, ${t.city} (Demo Address)`,
      pricePkr: t.price,
      areaSize: t.size,
      areaUnit: t.unit,
      bedrooms: null,
      bathrooms: 2,
      features: ["Dedicated Parking", "Standby Power", "High-Speed Fiber Ready", "24/7 Security", "Elevator Access"],
      description: `Demonstration commercial property: ${t.title} in ${t.area}, ${t.city}. Area: ${t.size} ${t.unit}. Fictional demonstration listing for portal testing.`,
      agentSlug: t.agent,
      agencySlug: t.agency,
      projectSlug: t.project,
      locationSlug: t.locSlug,
      imagePaths: pickCommImages(i),
    });
  });

  // 12 Residential & Commercial Plots
  const plotTemplates: Array<{
    title: string;
    cat: "Residential Plot" | "Commercial Plot";
    city: string;
    area: string;
    locSlug: string;
    price: number;
    size: string;
    unit: PropertySpec["areaUnit"];
    agent: string;
    agency: string;
    project: string | null;
  }> = [
    { title: "1 Kanal Level Residential Plot in DHA Phase 2 Islamabad", cat: "Residential Plot", city: "Islamabad", area: "DHA", locSlug: "dha", price: 52000000, size: "1", unit: "Kanal", agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "10 Marla Park-Facing Plot in Park View City", cat: "Residential Plot", city: "Islamabad", area: "Park View City", locSlug: "park-view-city", price: 24000000, size: "10", unit: "Marla", agent: "bilal-raza", agency: "margalla-crest-realty", project: "cedar-garden-villas" },
    { title: "14 Marla Corner Residential Plot in G-11/2", cat: "Residential Plot", city: "Islamabad", area: "G-11", locSlug: "g-11", price: 76000000, size: "14", unit: "Marla", agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "8 Marla Commercial Plot in Blue Area Extension", cat: "Commercial Plot", city: "Islamabad", area: "Blue Area", locSlug: "blue-area", price: 185000000, size: "8", unit: "Marla", agent: "ayesha-siddiqui", agency: "pakistan-property-center-islamabad", project: null },
    { title: "10 Marla Residential Plot in Capital Smart City", cat: "Residential Plot", city: "Rawalpindi", area: "Capital Smart City", locSlug: "capital-smart-city", price: 11500000, size: "10", unit: "Marla", agent: "hamza-javed", agency: "potohar-estate-advisory", project: "potohar-smart-enclave" },
    { title: "8 Marla Commercial Plot in Bahria Town Phase 8", cat: "Commercial Plot", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 64000000, size: "8", unit: "Marla", agent: "hamza-javed", agency: "potohar-estate-advisory", project: null },
    { title: "1 Kanal Residential Plot in DHA Phase 7 Lahore", cat: "Residential Plot", city: "Lahore", area: "DHA", locSlug: "dha", price: 48000000, size: "1", unit: "Kanal", agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: "dha-canal-residences" },
    { title: "4 Marla Commercial Plot in Gulberg III Lahore", cat: "Commercial Plot", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 112000000, size: "4", unit: "Marla", agent: "usman-tariq", agency: "canal-view-associates", project: null },
    { title: "500 Sq Yd Residential Plot in DHA Phase 8 Karachi", cat: "Residential Plot", city: "Karachi", area: "DHA", locSlug: "dha", price: 95000000, size: "500", unit: "Sq Yd", agent: "nadia-hussain", agency: "clifton-harbour-realty", project: null },
    { title: "200 Sq Yd Commercial Plot in Bahria Town Karachi", cat: "Commercial Plot", city: "Karachi", area: "Bahria Town", locSlug: "bahria-town", price: 38000000, size: "200", unit: "Sq Yd", agent: "saad-alvi", agency: "clifton-harbour-realty", project: null },
    { title: "10 Marla Residential Plot in Chenab Greens Multan", cat: "Residential Plot", city: "Multan", area: "Multan", locSlug: "multan", price: 13500000, size: "10", unit: "Marla", agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: "chenab-greens-community" },
    { title: "10 Marla Residential Plot in Hayatabad Phase 6", cat: "Residential Plot", city: "Peshawar", area: "Peshawar", locSlug: "peshawar", price: 29000000, size: "10", unit: "Marla", agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
  ];

  plotTemplates.forEach((t, i) => {
    propSpecs.push({
      publicId: `demo-pk-plot-${String(i + 1).padStart(3, "0")}`,
      title: t.title,
      purpose: "For Sale",
      propertyType: "Plot",
      category: t.cat,
      cityKey: t.city,
      areaKey: t.area,
      demoAddress: `Plot ${100 + i}, ${t.area}, ${t.city} (Demo Address)`,
      pricePkr: t.price,
      areaSize: t.size,
      areaUnit: t.unit,
      bedrooms: null,
      bathrooms: null,
      features: ["Paved Road Access", "Underground Utilities", "Street Lighting", "Nearby Park"],
      description: `Demonstration plot listing: ${t.title} (${t.size} ${t.unit}) in ${t.area}, ${t.city}. Fictional demonstration land parcel.`,
      agentSlug: t.agent,
      agencySlug: t.agency,
      projectSlug: t.project,
      locationSlug: t.locSlug,
      imagePaths: pickPlotImages(i),
    });
  });

  // 12 Rental Properties
  const rentTemplates: Array<{
    title: string;
    cat: PropertySpec["category"];
    ptype: "House" | "Apartment" | "Commercial";
    city: string;
    area: string;
    locSlug: string;
    price: number;
    size: string;
    unit: PropertySpec["areaUnit"];
    beds: number | null;
    baths: number | null;
    agent: string;
    agency: string;
    project: string | null;
  }> = [
    { title: "1 Kanal Full House for Rent in F-10/3 Islamabad", cat: "House", ptype: "House", city: "Islamabad", area: "F-10", locSlug: "f-10", price: 380000, size: "1", unit: "Kanal", beds: 5, baths: 5, agent: "tariq-mahmood", agency: "pakistan-property-center-islamabad", project: null },
    { title: "Furnished 2-Bed Apartment for Rent in E-11", cat: "Apartment", ptype: "Apartment", city: "Islamabad", area: "E-11", locSlug: "e-11", price: 145000, size: "1,400", unit: "Sq Ft", beds: 2, baths: 2, agent: "zainab-farooq", agency: "margalla-crest-realty", project: "margalla-view-residences" },
    { title: "10 Marla Upper Portion for Rent in G-11/4", cat: "Flat", ptype: "Apartment", city: "Islamabad", area: "G-11", locSlug: "g-11", price: 110000, size: "10", unit: "Marla", beds: 3, baths: 3, agent: "zainab-farooq", agency: "margalla-crest-realty", project: null },
    { title: "Corporate Office Suite for Rent in Blue Area", cat: "Office", ptype: "Commercial", city: "Islamabad", area: "Blue Area", locSlug: "blue-area", price: 450000, size: "2,800", unit: "Sq Ft", beds: null, baths: 2, agent: "ayesha-siddiqui", agency: "pakistan-property-center-islamabad", project: "jinnah-corporate-tower" },
    { title: "10 Marla House for Rent in Bahria Town Phase 7", cat: "House", ptype: "House", city: "Rawalpindi", area: "Bahria Town", locSlug: "bahria-town", price: 165000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "sana-qureshi", agency: "potohar-estate-advisory", project: null },
    { title: "1 Kanal Modern House for Rent in DHA Phase 5 Lahore", cat: "House", ptype: "House", city: "Lahore", area: "DHA", locSlug: "dha", price: 420000, size: "1", unit: "Kanal", beds: 5, baths: 6, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: null },
    { title: "3-Bed Serviced Apartment for Rent in Gulberg", cat: "Apartment", ptype: "Apartment", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 240000, size: "2,100", unit: "Sq Ft", beds: 3, baths: 3, agent: "fatima-noor", agency: "canal-view-associates", project: "gulberg-galleria-suites" },
    { title: "Retail Shop for Rent on Main Boulevard Gulberg", cat: "Shop", ptype: "Commercial", city: "Lahore", area: "Gulberg", locSlug: "gulberg", price: 310000, size: "1,050", unit: "Sq Ft", beds: null, baths: 1, agent: "usman-tariq", agency: "canal-view-associates", project: null },
    { title: "300 Sq Yd House for Rent in DHA Phase 6 Karachi", cat: "House", ptype: "House", city: "Karachi", area: "DHA", locSlug: "dha", price: 350000, size: "300", unit: "Sq Yd", beds: 4, baths: 4, agent: "nadia-hussain", agency: "clifton-harbour-realty", project: null },
    { title: "Sea-View 3-Bed Flat for Rent in Clifton Horizon", cat: "Flat", ptype: "Apartment", city: "Karachi", area: "DHA", locSlug: "dha", price: 260000, size: "2,200", unit: "Sq Ft", beds: 3, baths: 3, agent: "saad-alvi", agency: "clifton-harbour-realty", project: "clifton-horizon-towers" },
    { title: "10 Marla Family Home for Rent in Faisalabad", cat: "House", ptype: "House", city: "Faisalabad", area: "Faisalabad", locSlug: "faisalabad", price: 125000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "kamran-bukhari", agency: "ravi-heritage-properties", project: null },
    { title: "10 Marla House for Rent in DHA Multan", cat: "House", ptype: "House", city: "Multan", area: "DHA", locSlug: "dha", price: 135000, size: "10", unit: "Marla", beds: 4, baths: 4, agent: "mahnoor-sheikh", agency: "ravi-heritage-properties", project: null },
  ];

  rentTemplates.forEach((t, i) => {
    const isComm = t.ptype === "Commercial";
    const isApt = t.ptype === "Apartment";
    propSpecs.push({
      publicId: `demo-pk-rent-${String(i + 1).padStart(3, "0")}`,
      title: t.title,
      purpose: "For Rent",
      propertyType: t.ptype,
      category: t.cat,
      cityKey: t.city,
      areaKey: t.area,
      demoAddress: `Street ${40 + i}, ${t.area}, ${t.city} (Demo Address)`,
      pricePkr: t.price,
      areaSize: t.size,
      areaUnit: t.unit,
      bedrooms: t.beds,
      bathrooms: t.baths,
      features: isComm
        ? ["24/7 Security", "Backup Power", "Dedicated Parking", "Elevator Access"]
        : ["Separate Utility Meters", "Car Parking", "24/7 Security", "Modern Kitchen"],
      description: `Demonstration rental property: ${t.title} in ${t.area}, ${t.city}. Monthly demonstration rent: PKR ${t.price.toLocaleString("en-PK")}. Fictional demonstration listing.`,
      agentSlug: t.agent,
      agencySlug: t.agency,
      projectSlug: t.project,
      locationSlug: t.locSlug,
      imagePaths: isComm ? pickCommImages(i + 8) : pickResImages(i + 15, isApt),
    });
  });

  // Insert or update properties & attach images if none exist
  for (const spec of propSpecs) {
    const agentEntryPk = agentPks.get(spec.agentSlug) ?? null;
    const agencyEntryPk = agencyPks.get(spec.agencySlug) ?? null;
    const projectEntryPk = spec.projectSlug ? (projectPks.get(spec.projectSlug) ?? null) : null;
    const locationEntryPk = locationPks.get(spec.locationSlug) ?? null;
    const areaSqFt = toSqFt(Number(spec.areaSize.replace(/,/g, "")), spec.areaUnit);

    const existing = await db
      .select({ propertyPk: properties.propertyPk })
      .from(properties)
      .where(eq(properties.publicId, spec.publicId))
      .limit(1);

    let propertyPk: number;
    if (existing[0]) {
      propertyPk = existing[0].propertyPk;
      await db
        .update(properties)
        .set({
          title: spec.title,
          purpose: spec.purpose,
          propertyType: spec.propertyType,
          category: spec.category,
          cityKey: spec.cityKey,
          areaKey: spec.areaKey,
          demoAddress: spec.demoAddress,
          pricePkr: spec.pricePkr,
          areaSize: spec.areaSize,
          areaUnit: spec.areaUnit,
          areaSqFt,
          bedrooms: spec.bedrooms,
          bathrooms: spec.bathrooms,
          featuresJson: JSON.stringify(spec.features),
          isDemo: 1,
          description: spec.description,
          availabilityState: "Available (Demo)",
          approvalState: "approved",
          publicAuthorized: 1,
          publicationState: "published",
          publishedAt: now,
          deletedAt: null,
          agentEntryPk,
          agencyEntryPk,
          projectEntryPk,
          locationEntryPk,
          updatedAt: now,
        })
        .where(eq(properties.propertyPk, propertyPk));
    } else {
      const inserted = await db
        .insert(properties)
        .values({
          publicId: spec.publicId,
          title: spec.title,
          purpose: spec.purpose,
          propertyType: spec.propertyType,
          category: spec.category,
          cityKey: spec.cityKey,
          areaKey: spec.areaKey,
          demoAddress: spec.demoAddress,
          pricePkr: spec.pricePkr,
          areaSize: spec.areaSize,
          areaUnit: spec.areaUnit,
          areaSqFt,
          bedrooms: spec.bedrooms,
          bathrooms: spec.bathrooms,
          featuresJson: JSON.stringify(spec.features),
          isDemo: 1,
          description: spec.description,
          availabilityState: "Available (Demo)",
          approvalState: "approved",
          publicAuthorized: 1,
          publicationState: "published",
          publishedAt: now,
          deletedAt: null,
          agentEntryPk,
          agencyEntryPk,
          projectEntryPk,
          locationEntryPk,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ propertyPk: properties.propertyPk });
      propertyPk = inserted[0]!.propertyPk;
    }

    const existingImages = await db
      .select({ propertyImagePk: propertyImages.propertyImagePk })
      .from(propertyImages)
      .where(eq(propertyImages.propertyPk, propertyPk))
      .limit(1);

    if (!existingImages[0]) {
      for (let imgIdx = 0; imgIdx < spec.imagePaths.length; imgIdx++) {
        const imgPath = spec.imagePaths[imgIdx]!;
        const stored = await copyPoolImageToPropertyStorage(imgPath);
        const mediaRes = await db
          .insert(mediaObjects)
          .values({
            publicId: randomUUID(),
            ownerPropertyPk: propertyPk,
            storageObjectRef: stored.storageObjectRef,
            uploadState: "available",
            accessState: "public_eligible",
            rightsState: "cleared",
            cleanupState: "not_required",
            byteSize: stored.byteSize,
            mimeType: "image/jpeg",
            widthPx: stored.widthPx,
            heightPx: stored.heightPx,
            contentSha256: stored.sha256,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ mediaPk: mediaObjects.mediaPk });

        await db.insert(propertyImages).values({
          propertyPk,
          mediaPk: mediaRes[0]!.mediaPk,
          imageSlotId: `slot-${imgIdx + 1}`,
          versionNo: 1,
          associationState: "active",
          isCurrent: 1,
          altText: `${spec.title} — photo ${imgIdx + 1} (demonstration)`,
          sortOrder: imgIdx,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  console.log(
    `Seeded: ${agencyDefs.length} agencies, ${agentDefs.length} agents, ${locationDefs.length} locations, ${projectDefs.length} projects, ${articleDefs.length} articles, ${propSpecs.length} properties.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
