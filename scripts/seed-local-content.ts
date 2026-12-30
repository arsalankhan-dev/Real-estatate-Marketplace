import { mkdir } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import sharp from "sharp";

type Fixture = Readonly<{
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
}>;

type RelationFixture = Readonly<{
  sourcePublicId: string;
  sourceFamily: Fixture["family"];
  targetPublicId: string;
  targetFamily: Fixture["family"];
  relationType: "parent" | "located_in" | "authored_by" | "associated_with";
}>;

const fixtures: readonly Fixture[] = [
  {
    publicId: "local-project-green-courtyard",
    family: "project",
    slug: "green-courtyard",
    title: "Cedar Garden Residences",
    summary: "A modern residential project showcase with landscaped courtyards.",
    body: "This entry is fictional. It does not represent a developer, project, price, approval, or real market fact.",
  },
  {
    publicId: "local-project-riverstone-demo",
    family: "project",
    slug: "riverstone-sample",
    title: "Riverstone Heights",
    summary: "A premium apartment project showcase for a local property directory.",
    body: "This fictional project is seeded only for local layout testing. It has no real developer, pricing, approval, or availability.",
  },
  {
    publicId: "local-project-horizon-demo",
    family: "project",
    slug: "horizon-sample",
    title: "Horizon Business Park",
    summary: "A contemporary commercial project showcase for offices and retail.",
    body: "This fictional project is not a real business, building, investment, or offer.",
  },
  {
    publicId: "local-developer-example",
    family: "developer",
    slug: "example-developer",
    title: "Example Developer",
    summary: "A fictional developer profile for local interface testing.",
    body: "This profile is synthetic and is not a representation or verification of a real company.",
  },
  {
    publicId: "local-marketer-example",
    family: "marketer",
    slug: "example-marketer",
    title: "Example Marketing Team",
    summary: "A fictional marketing team fixture.",
    body: "This profile is synthetic and must not be presented as a real professional listing.",
  },
  {
    publicId: "local-agent-example",
    family: "agent",
    slug: "example-agent",
    title: "Aariz Khan",
    summary: "Residential property consultant — demo profile.",
    body: "No person, identity, license, contact, or verification status is represented.",
  },
  {
    publicId: "local-agent-example-two",
    family: "agent",
    slug: "example-agent-two",
    title: "Hira Shah",
    summary: "Apartment and rental specialist — demo profile.",
    body: "This profile is synthetic and represents no person, identity, license, contact, or verification status.",
  },
  {
    publicId: "local-agent-example-three",
    family: "agent",
    slug: "example-agent-three",
    title: "Omar Malik",
    summary: "Commercial property consultant — demo profile.",
    body: "This profile is synthetic and must not be presented as a real professional listing.",
  },
  {
    publicId: "local-agency-example",
    family: "agency",
    slug: "example-agency",
    title: "Aariz Property Consultants",
    summary: "A full-service residential property showcase agency — demo.",
    body: "No organization, identity, license, contact, or verification status is represented.",
  },
  {
    publicId: "local-agency-example-two",
    family: "agency",
    slug: "example-agency-two",
    title: "Haven & Key Realty",
    summary: "Homes, rentals and commercial property showcase — demo.",
    body: "This synthetic entry is not a real agency and includes no real business details or verification.",
  },
  {
    publicId: "local-editorial-example",
    family: "editorial",
    slug: "synthetic-property-guide",
    title: "A Sample Checklist for Comparing Listings",
    summary: "Original synthetic editorial content used to test article cards and routes.",
    body: "This article is synthetic. It provides no legal, tax, investment, or market advice.",
  },
  {
    publicId: "local-editorial-viewing-demo",
    family: "editorial",
    slug: "planning-a-property-viewing",
    title: "Planning a Property Viewing",
    summary: "A short synthetic article preview with no claims about a real property.",
    body: "This original sample demonstrates an editorial page layout. It is not professional, legal, or financial advice.",
  },
  {
    publicId: "local-editorial-search-demo",
    family: "editorial",
    slug: "organizing-your-property-search",
    title: "Organizing Your Property Search",
    summary: "A fictional editorial card for local homepage and route checks.",
    body: "This sample is synthetic interface content and makes no claims about market conditions or outcomes.",
  },
  {
    publicId: "local-author-example",
    family: "author",
    slug: "example-author",
    title: "Example Author",
    summary: "A fictional editorial author profile.",
    body: "This author and all displayed credentials are synthetic.",
  },
  {
    publicId: "local-location-example",
    family: "location",
    slug: "islamabad",
    title: "Islamabad",
    summary: "Synthetic location preview. No market statistics or listing counts are represented.",
    body: "This is a synthetic directory preview. It contains no verified neighborhood facts, market statistics, listing counts, or property source data.",
  },
  {
    publicId: "local-location-lahore",
    family: "location",
    slug: "lahore",
    title: "Lahore",
    summary: "Synthetic location preview. No market statistics or listing counts are represented.",
    body: "This is a synthetic directory preview. It contains no verified neighborhood facts, market statistics, listing counts, or property source data.",
  },
  {
    publicId: "local-location-karachi",
    family: "location",
    slug: "karachi",
    title: "Karachi",
    summary: "Synthetic location preview. No market statistics or listing counts are represented.",
    body: "This is a synthetic directory preview. It contains no verified neighborhood facts, market statistics, listing counts, or property source data.",
  },
  {
    publicId: "local-location-islamabad-sample-area",
    family: "location",
    slug: "islamabad-sample-area",
    title: "Synthetic Islamabad Area",
    summary: "A fictional area entry nested beneath the synthetic Islamabad city.",
    body: "This area is synthetic and makes no claims about a real neighborhood, boundary, market, or property.",
  },
  {
    publicId: "local-location-islamabad-sample-society",
    family: "location",
    slug: "islamabad-sample-society",
    title: "Synthetic Islamabad Society",
    summary: "A fictional society entry nested beneath the synthetic Islamabad city.",
    body: "This society is synthetic and makes no claims about a real development, boundary, approval, market, or property.",
  },
  {
    publicId: "local-information-about",
    family: "information",
    slug: "about",
    title: "About this local demonstration",
    summary: "Original synthetic information about this local website.",
    body: "The project demonstrates local page structure. It contains no real listings or professional claims.",
  },
];

const relations: readonly RelationFixture[] = [
  {
    sourcePublicId: "local-location-example",
    sourceFamily: "location",
    targetPublicId: "local-location-islamabad-sample-area",
    targetFamily: "location",
    relationType: "parent",
  },
  {
    sourcePublicId: "local-location-example",
    sourceFamily: "location",
    targetPublicId: "local-location-islamabad-sample-society",
    targetFamily: "location",
    relationType: "associated_with",
  },
  ...[
    ["local-project-green-courtyard", "local-developer-example", "local-marketer-example"],
    ["local-project-riverstone-demo", "local-developer-example", "local-marketer-example"],
    ["local-project-horizon-demo", "local-developer-example", "local-marketer-example"],
  ].flatMap(([projectId, developerId, marketerId]) => [
    {
      sourcePublicId: projectId,
      sourceFamily: "project" as const,
      targetPublicId: developerId,
      targetFamily: "developer" as const,
      relationType: "associated_with" as const,
    },
    {
      sourcePublicId: projectId,
      sourceFamily: "project" as const,
      targetPublicId: marketerId,
      targetFamily: "marketer" as const,
      relationType: "associated_with" as const,
    },
    {
      sourcePublicId: projectId,
      sourceFamily: "project" as const,
      targetPublicId: "local-location-example",
      targetFamily: "location" as const,
      relationType: "located_in" as const,
    },
  ]),
  ...[
    "local-editorial-example",
    "local-editorial-viewing-demo",
    "local-editorial-search-demo",
  ].map((editorialId) => ({
    sourcePublicId: editorialId,
    sourceFamily: "editorial" as const,
    targetPublicId: "local-author-example",
    targetFamily: "author" as const,
    relationType: "authored_by" as const,
  })),
  ...[
    "local-agent-example",
    "local-agent-example-two",
    "local-agent-example-three",
  ].map((agentId) => ({
    sourcePublicId: agentId,
    sourceFamily: "agent" as const,
    targetPublicId: "local-location-example",
    targetFamily: "location" as const,
    relationType: "located_in" as const,
  })),
  ...["local-agency-example", "local-agency-example-two"].map((agencyId) => ({
    sourcePublicId: agencyId,
    sourceFamily: "agency" as const,
    targetPublicId: "local-location-example",
    targetFamily: "location" as const,
    relationType: "located_in" as const,
  })),
];

async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV === "production" ||
    process.env.APP_ENV === "staging"
  ) {
    throw new Error("Synthetic local content seeding is disabled outside local development.");
  }
  await mkdir(resolve(process.cwd(), ".local"), { recursive: true });
  const client = createClient({ url: "file:.local/dev.db" });
  await client.execute("PRAGMA foreign_keys = ON");
  const database = drizzle(client);
  await migrate(database, {
    migrationsFolder: resolve(process.cwd(), "drizzle"),
  });
  const demoImages = [
    ["projects", "cedar-garden", "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85"],
    ["projects", "riverstone-heights", "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1600&q=85"],
    ["projects", "horizon-business-park", "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85"],
    ["agents", "aariz-khan", "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85"],
    ["agents", "hira-shah", "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85"],
    ["agents", "omar-malik", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=85"],
    ["agencies", "aariz-property-consultants", "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1600&q=85"],
    ["agencies", "haven-and-key", "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1600&q=85"],
  ] as const;
  for (const [family, name, url] of demoImages) {
    const directory = resolve(process.cwd(), "public", "demo", family);
    const target = resolve(directory, `${name}.jpg`);
    await mkdir(directory, { recursive: true });
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Could not download demo image for ${name}.`);
    }
    const bytes = await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate()
      .resize(family === "agents" ? 900 : 1600, family === "agents" ? 900 : 1100, {
        fit: "cover",
        position: "centre",
      })
      .jpeg({ quality: 84 })
      .toBuffer();
    await writeFile(target, bytes);
  }
  for (const fixture of fixtures) {
    await client.execute({
      sql: `
        INSERT INTO local_content_entries (
          public_id, family, slug, title, summary, body,
          synthetic_data, publication_state, visibility_state,
          is_indexable, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 'published', 'public', 0, ?, ?)
        ON CONFLICT(public_id) DO UPDATE SET
          family = excluded.family,
          slug = excluded.slug,
          title = excluded.title,
          summary = excluded.summary,
          body = excluded.body,
          synthetic_data = excluded.synthetic_data,
          publication_state = excluded.publication_state,
          visibility_state = excluded.visibility_state,
          is_indexable = excluded.is_indexable,
          updated_at = excluded.updated_at
      `,
      args: [
        fixture.publicId,
        fixture.family,
        fixture.slug,
        fixture.title,
        fixture.summary,
        fixture.body,
        new Date().toISOString(),
        new Date().toISOString(),
      ],
    });
  }
  for (const relation of relations) {
      await client.execute({
        sql: `
          INSERT INTO local_content_entry_relations (
            source_entry_pk, target_entry_pk, relation_type, sort_order, created_at
          )
          SELECT source.entry_pk, target.entry_pk, ?, 0, ?
          FROM local_content_entries AS source
          INNER JOIN local_content_entries AS target
            ON target.public_id = ? AND target.family = ?
            AND target.synthetic_data = 1
            AND target.publication_state = 'published'
            AND target.visibility_state = 'public'
          WHERE source.public_id = ? AND source.family = ?
            AND source.synthetic_data = 1
            AND source.publication_state = 'published'
            AND source.visibility_state = 'public'
          ON CONFLICT(source_entry_pk, target_entry_pk, relation_type) DO NOTHING
        `,
        args: [
          relation.relationType,
          new Date().toISOString(),
          relation.targetPublicId,
          relation.targetFamily,
          relation.sourcePublicId,
          relation.sourceFamily,
        ],
      });
  }
  const propertyFixtures = [
    {
      publicId: "synthetic-local-rent-family-home",
      title: "Cedar Grove Family Home",
      purpose: "For Rent",
      propertyType: "House",
      cityKey: "Islamabad",
      description: "A furnished four-bedroom demo home with a landscaped lawn, covered parking and open living spaces. Fictional local showcase listing; no real availability or offer is represented.",
      imageUrls: [
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1600&q=85",
      ],
    },
    {
      publicId: "synthetic-local-rent-city-apartment",
      title: "Lakeview Residences Apartment",
      purpose: "For Rent",
      propertyType: "Apartment",
      cityKey: "Lahore",
      description: "A bright three-bedroom apartment demo with a modern kitchen, lounge and balcony. Fictional local showcase listing; no real availability or offer is represented.",
      imageUrls: [
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1560185007-c5ca9d2c014d?auto=format&fit=crop&w=1600&q=85",
      ],
    },
    {
      publicId: "synthetic-local-rent-commercial-space",
      title: "Dawn Business Centre",
      purpose: "For Rent",
      propertyType: "Commercial",
      cityKey: "Karachi",
      description: "A flexible commercial suite demo suitable for a showroom or office setup. Fictional local showcase listing; no real availability or offer is represented.",
      imageUrls: [
        "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=85",
        "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1600&q=85",
      ],
    },
  ] as const;

  await mkdir(resolve(process.cwd(), ".local", "property-images"), { recursive: true });
  for (const fixture of propertyFixtures) {
    const now = new Date().toISOString();
    await client.execute({
      sql: `
        INSERT INTO properties (
          public_id, title, purpose, property_type, city_key, description,
          availability_state, approval_state, public_authorized, publication_state,
          published_at, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'Synthetic local availability', 'approved', 1, 'published', ?, NULL, ?, ?)
        ON CONFLICT(public_id) DO UPDATE SET
          title = excluded.title,
          purpose = excluded.purpose,
          property_type = excluded.property_type,
          city_key = excluded.city_key,
          description = excluded.description,
          availability_state = excluded.availability_state,
          approval_state = excluded.approval_state,
          public_authorized = excluded.public_authorized,
          publication_state = excluded.publication_state,
          published_at = excluded.published_at,
          deleted_at = excluded.deleted_at,
          updated_at = excluded.updated_at
      `,
      args: [
        fixture.publicId,
        fixture.title,
        fixture.purpose,
        fixture.propertyType,
        fixture.cityKey,
        fixture.description,
        now,
        now,
        now,
      ],
    });

    const propertyRow = await client.execute({
      sql: "SELECT property_pk FROM properties WHERE public_id = ?",
      args: [fixture.publicId],
    });
    const propertyPk = propertyRow.rows[0]?.property_pk;
    if (typeof propertyPk !== "number" && typeof propertyPk !== "bigint") continue;

    await client.execute({
      sql: "DELETE FROM property_images WHERE property_pk = ?",
      args: [Number(propertyPk)],
    });
    await client.execute({
      sql: "DELETE FROM media_objects WHERE owner_property_pk = ?",
      args: [Number(propertyPk)],
    });

    for (let sortOrder = 0; sortOrder < fixture.imageUrls.length; sortOrder += 1) {
      const response = await fetch(fixture.imageUrls[sortOrder]);
      if (!response.ok) {
        throw new Error(`Could not download demo image ${sortOrder + 1} for ${fixture.title}.`);
      }
      const sourceBytes = Buffer.from(await response.arrayBuffer());
      const imageBytes = await sharp(sourceBytes)
        .rotate()
        .resize(1600, 1100, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 84 })
        .toBuffer();
      const metadata = await sharp(imageBytes).metadata();
      const storageObjectRef = `${randomUUID()}.jpg`;
      await writeFile(resolve(process.cwd(), ".local", "property-images", storageObjectRef), imageBytes);

      const mediaResult = await client.execute({
        sql: `
          INSERT INTO media_objects (
            public_id, owner_property_pk, storage_object_ref, upload_state, access_state,
            rights_state, cleanup_state, byte_size, mime_type, width_px, height_px,
            content_sha256, created_at, updated_at
          ) VALUES (?, ?, ?, 'available', 'public_eligible', 'cleared', 'not_required', ?, 'image/jpeg', ?, ?, ?, ?, ?)
        `,
        args: [
          randomUUID(),
          Number(propertyPk),
          storageObjectRef,
          imageBytes.length,
          metadata.width ?? 1600,
          metadata.height ?? 1100,
          createHash("sha256").update(imageBytes).digest("hex"),
          now,
          now,
        ],
      });
      const mediaPk = mediaResult.lastInsertRowid;
      await client.execute({
        sql: `
          INSERT INTO property_images (
            property_pk, media_pk, image_slot_id, version_no, association_state, is_current,
            alt_text, sort_order, created_at, updated_at
          ) VALUES (?, ?, ?, 1, 'active', 1, ?, ?, ?, ?)
        `,
        args: [
          Number(propertyPk),
          Number(mediaPk),
          `image-${randomUUID()}`,
          `Realistic interior and exterior view for ${fixture.title}`,
          sortOrder,
          now,
          now,
        ],
      });
    }
  }
  client.close();
  console.log(
      `Seeded ${fixtures.length} synthetic local content entries, ${relations.length} idempotent relations, and ${propertyFixtures.length} synthetic rental properties with local test media.`,
  );
}

void main();
