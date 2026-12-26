import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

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
    title: "Synthetic Garden Court Project",
    summary: "A fictional project card for local homepage and route testing.",
    body: "This entry is fictional. It does not represent a developer, project, price, approval, or real market fact.",
  },
  {
    publicId: "local-project-riverstone-demo",
    family: "project",
    slug: "riverstone-sample",
    title: "Synthetic Riverstone Residences",
    summary: "A sample project entry with no real location or construction claims.",
    body: "This fictional project is seeded only for local layout testing. It has no real developer, pricing, approval, or availability.",
  },
  {
    publicId: "local-project-horizon-demo",
    family: "project",
    slug: "horizon-sample",
    title: "Synthetic Horizon Workspaces",
    summary: "A fictional commercial project preview for local development.",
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
    title: "Example Agent One",
    summary: "A fictional professional profile card for local UI testing.",
    body: "No person, identity, license, contact, or verification status is represented.",
  },
  {
    publicId: "local-agent-example-two",
    family: "agent",
    slug: "example-agent-two",
    title: "Example Agent Two",
    summary: "A second fictional professional profile for layout testing.",
    body: "This profile is synthetic and represents no person, identity, license, contact, or verification status.",
  },
  {
    publicId: "local-agent-example-three",
    family: "agent",
    slug: "example-agent-three",
    title: "Example Agent Three",
    summary: "A fictional profile entry with no real contact information.",
    body: "This profile is synthetic and must not be presented as a real professional listing.",
  },
  {
    publicId: "local-agency-example",
    family: "agency",
    slug: "example-agency",
    title: "Example Property Studio",
    summary: "A fictional agency card for local route and responsive testing.",
    body: "No organization, identity, license, contact, or verification status is represented.",
  },
  {
    publicId: "local-agency-example-two",
    family: "agency",
    slug: "example-agency-two",
    title: "Sample Homes Collective",
    summary: "A second fictional agency preview with no business claims.",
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
  for (const fixture of fixtures) {
    await client.execute({
      sql: `
        INSERT INTO local_content_entries (
          public_id, family, slug, title, summary, body,
          synthetic_data, publication_state, visibility_state,
          is_indexable, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 'published', 'public', 0, ?, ?)
        ON CONFLICT(public_id) DO NOTHING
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
  await client.execute({
    sql: `
      INSERT INTO properties (
        public_id, title, purpose, property_type, city_key, description,
        approval_state, public_authorized, publication_state, published_at,
        deleted_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'approved', 1, 'published', ?, NULL, ?, ?)
      ON CONFLICT(public_id) DO NOTHING
    `,
    args: [
      "synthetic-local-homepage-property",
      "Synthetic Local Family Home",
      "For Sale",
      "House",
      "Islamabad",
      "A clearly fictional property fixture used only to verify the local homepage, search results and property detail layout. It is not a real listing.",
      new Date().toISOString(),
      new Date().toISOString(),
      new Date().toISOString(),
    ],
  });
  client.close();
  console.log(
      `Seeded ${fixtures.length} synthetic local content entries, ${relations.length} idempotent relations, and 1 synthetic local property without media.`,
  );
}

void main();
