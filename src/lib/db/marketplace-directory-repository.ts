import "server-only";

import { and, asc, count, eq, isNull, or } from "drizzle-orm";
import { parseJsonRecord } from "@/modules/properties/formatting";
import type { PublicPropertyCard } from "@/modules/properties/public-catalog";
import type { LocalDatabase } from "./client";
import { getPropertiesByForeignKey } from "./public-property-repository";
import {
  localContentEntries,
  localContentEntryRelations,
  properties,
} from "./schema";

export interface DirectoryEntryBase {
  entryPk: number;
  publicId: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  isDemo: boolean;
}

export interface AgentDirectoryItem extends DirectoryEntryBase {
  designation: string;
  city: string;
  areasOfOperation: string[];
  demoPhone: string;
  demoEmail: string;
  experienceYears: number | null;
  specialization: string;
  portraitImage: string | null;
  agencySlug: string | null;
  agencyTitle: string | null;
  propertyCount: number;
}

export interface AgencyDirectoryItem extends DirectoryEntryBase {
  city: string;
  demoAddress: string;
  demoPhone: string;
  demoEmail: string;
  establishedYear: number | null;
  tagline: string;
  coverImage: string | null;
  agentCount: number;
  propertyCount: number;
}

export interface ProjectDirectoryItem extends DirectoryEntryBase {
  city: string;
  area: string;
  projectCategory: string;
  propertyTypes: string[];
  demoPriceRange: string;
  sampleStatus: string;
  coverImage: string | null;
  galleryImages: string[];
  agencySlug: string | null;
  propertyCount: number;
}

export interface LocationDirectoryItem extends DirectoryEntryBase {
  city: string;
  area: string | null;
  locationType: "city" | "area";
  coverImage: string | null;
  highlights: string[];
  propertyCount: number;
}

export interface ArticleDirectoryItem extends DirectoryEntryBase {
  category: string;
  publishedDateLabel: string;
  readingTime: string;
  authorName: string;
  coverImage: string | null;
}

function publishedEntryPredicate(
  family: "agent" | "agency" | "project" | "location" | "editorial",
) {
  return and(
    eq(localContentEntries.family, family),
    eq(localContentEntries.publicationState, "published"),
    eq(localContentEntries.visibilityState, "public"),
  );
}

function publishedPropertyPredicate() {
  return and(
    eq(properties.approvalState, "approved"),
    eq(properties.publicAuthorized, 1),
    eq(properties.publicationState, "published"),
    isNull(properties.deletedAt),
  );
}

function asString(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : fallback;
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

function mapAgentRow(
  row: typeof localContentEntries.$inferSelect,
  propertyCount = 0,
): AgentDirectoryItem {
  const m = parseJsonRecord(row.metadataJson);
  return {
    entryPk: row.entryPk,
    publicId: row.publicId,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isDemo: row.syntheticData === 1 || m.isDemo === true,
    designation: asString(m.designation, "Real Estate Consultant (Demo)"),
    city: asString(m.city, "Islamabad"),
    areasOfOperation: asStringArray(m.areasOfOperation),
    demoPhone: asString(m.demoPhone, "+92 300 0000000 (Demo)"),
    demoEmail: asString(m.demoEmail, "demo@example.invalid"),
    experienceYears: typeof m.experienceYears === "number" ? m.experienceYears : null,
    specialization: asString(m.specialization, "Residential & Commercial"),
    portraitImage: typeof m.portraitImage === "string" ? m.portraitImage : null,
    agencySlug: typeof m.agencySlug === "string" ? m.agencySlug : null,
    agencyTitle: typeof m.agencyTitle === "string" ? m.agencyTitle : null,
    propertyCount,
  };
}

function mapAgencyRow(
  row: typeof localContentEntries.$inferSelect,
  agentCount = 0,
  propertyCount = 0,
): AgencyDirectoryItem {
  const m = parseJsonRecord(row.metadataJson);
  return {
    entryPk: row.entryPk,
    publicId: row.publicId,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isDemo: row.syntheticData === 1 || m.isDemo === true,
    city: asString(m.city, "Islamabad"),
    demoAddress: asString(m.demoAddress, "Islamabad (Demo Address)"),
    demoPhone: asString(m.demoPhone, "+92 51 0000000 (Demo)"),
    demoEmail: asString(m.demoEmail, "agency.demo@example.invalid"),
    establishedYear: typeof m.establishedYear === "number" ? m.establishedYear : null,
    tagline: asString(m.tagline, row.summary),
    coverImage: typeof m.coverImage === "string" ? m.coverImage : null,
    agentCount,
    propertyCount,
  };
}

function mapProjectRow(
  row: typeof localContentEntries.$inferSelect,
  propertyCount = 0,
): ProjectDirectoryItem {
  const m = parseJsonRecord(row.metadataJson);
  const coverImage = typeof m.coverImage === "string" ? m.coverImage : null;
  const gallery = asStringArray(m.galleryImages);
  return {
    entryPk: row.entryPk,
    publicId: row.publicId,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isDemo: row.syntheticData === 1 || m.isDemo === true,
    city: asString(m.city, "Islamabad"),
    area: asString(m.area, ""),
    projectCategory: asString(m.projectCategory, "Development Showcase"),
    propertyTypes: asStringArray(m.propertyTypes),
    demoPriceRange: asString(m.demoPriceRange, "On Inquiry (Demo)"),
    sampleStatus: asString(m.sampleStatus, "Showcase (Demo)"),
    coverImage,
    galleryImages: gallery.length > 0 ? gallery : coverImage ? [coverImage] : [],
    agencySlug: typeof m.agencySlug === "string" ? m.agencySlug : null,
    propertyCount,
  };
}

function mapLocationRow(
  row: typeof localContentEntries.$inferSelect,
  propertyCount = 0,
): LocationDirectoryItem {
  const m = parseJsonRecord(row.metadataJson);
  return {
    entryPk: row.entryPk,
    publicId: row.publicId,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isDemo: row.syntheticData === 1 || m.isDemo === true,
    city: asString(m.city, row.title),
    area: typeof m.area === "string" ? m.area : null,
    locationType: m.locationType === "area" ? "area" : "city",
    coverImage: typeof m.coverImage === "string" ? m.coverImage : null,
    highlights: asStringArray(m.highlights),
    propertyCount,
  };
}

function mapArticleRow(
  row: typeof localContentEntries.$inferSelect,
): ArticleDirectoryItem {
  const m = parseJsonRecord(row.metadataJson);
  return {
    entryPk: row.entryPk,
    publicId: row.publicId,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isDemo: row.syntheticData === 1 || m.isDemo === true,
    category: asString(m.category, "Real Estate Guide"),
    publishedDateLabel: asString(m.publishedDateLabel, "Demo Edition"),
    readingTime: asString(m.readingTime, "5 min read"),
    authorName: asString(m.authorName, "Marketplace Editorial Desk (Demo)"),
    coverImage: typeof m.coverImage === "string" ? m.coverImage : null,
  };
}

export async function listAgents(
  database: LocalDatabase,
  limit = 50,
): Promise<AgentDirectoryItem[]> {
  const [rows, counts] = await Promise.all([
    database
      .select()
      .from(localContentEntries)
      .where(publishedEntryPredicate("agent"))
      .orderBy(asc(localContentEntries.entryPk))
      .limit(limit),
    database
      .select({
        agentEntryPk: properties.agentEntryPk,
        total: count(),
      })
      .from(properties)
      .where(publishedPropertyPredicate())
      .groupBy(properties.agentEntryPk),
  ]);
  const countMap = new Map<number, number>();
  for (const c of counts) {
    if (c.agentEntryPk !== null) countMap.set(c.agentEntryPk, c.total);
  }
  return rows.map((r) => mapAgentRow(r, countMap.get(r.entryPk) ?? 0));
}

export async function getAgentBySlug(
  database: LocalDatabase,
  slug: string,
): Promise<{
  agent: AgentDirectoryItem;
  agency: AgencyDirectoryItem | null;
  properties: readonly PublicPropertyCard[];
} | null> {
  const rows = await database
    .select()
    .from(localContentEntries)
    .where(and(publishedEntryPredicate("agent"), eq(localContentEntries.slug, slug)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const agent = mapAgentRow(row);
  const [managedProps, agencyRows] = await Promise.all([
    getPropertiesByForeignKey(database, "agentEntryPk", row.entryPk, 30),
    agent.agencySlug
      ? database
          .select()
          .from(localContentEntries)
          .where(
            and(
              publishedEntryPredicate("agency"),
              eq(localContentEntries.slug, agent.agencySlug),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  return {
    agent: { ...agent, propertyCount: managedProps.length },
    agency: agencyRows[0] ? mapAgencyRow(agencyRows[0]) : null,
    properties: managedProps,
  };
}

export async function listAgencies(
  database: LocalDatabase,
  limit = 50,
): Promise<AgencyDirectoryItem[]> {
  const [rows, propCounts, relRows] = await Promise.all([
    database
      .select()
      .from(localContentEntries)
      .where(publishedEntryPredicate("agency"))
      .orderBy(asc(localContentEntries.entryPk))
      .limit(limit),
    database
      .select({
        agencyEntryPk: properties.agencyEntryPk,
        total: count(),
      })
      .from(properties)
      .where(publishedPropertyPredicate())
      .groupBy(properties.agencyEntryPk),
    database
      .select({
        sourceEntryPk: localContentEntryRelations.sourceEntryPk,
        targetEntryPk: localContentEntryRelations.targetEntryPk,
      })
      .from(localContentEntryRelations)
      .where(eq(localContentEntryRelations.relationType, "associated_with")),
  ]);

  const propMap = new Map<number, number>();
  for (const c of propCounts) {
    if (c.agencyEntryPk !== null) propMap.set(c.agencyEntryPk, c.total);
  }
  const agentCountMap = new Map<number, number>();
  for (const rel of relRows) {
    agentCountMap.set(rel.sourceEntryPk, (agentCountMap.get(rel.sourceEntryPk) ?? 0) + 1);
  }

  return rows.map((r) =>
    mapAgencyRow(r, agentCountMap.get(r.entryPk) ?? 0, propMap.get(r.entryPk) ?? 0),
  );
}

export async function getAgencyBySlug(
  database: LocalDatabase,
  slug: string,
): Promise<{
  agency: AgencyDirectoryItem;
  agents: AgentDirectoryItem[];
  properties: readonly PublicPropertyCard[];
} | null> {
  const rows = await database
    .select()
    .from(localContentEntries)
    .where(and(publishedEntryPredicate("agency"), eq(localContentEntries.slug, slug)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const [allAgents, agencyProps] = await Promise.all([
    listAgents(database, 100),
    getPropertiesByForeignKey(database, "agencyEntryPk", row.entryPk, 30),
  ]);
  const agents = allAgents.filter((a) => a.agencySlug === slug);

  return {
    agency: mapAgencyRow(row, agents.length, agencyProps.length),
    agents,
    properties: agencyProps,
  };
}

export async function listProjects(
  database: LocalDatabase,
  limit = 50,
): Promise<ProjectDirectoryItem[]> {
  const [rows, propCounts] = await Promise.all([
    database
      .select()
      .from(localContentEntries)
      .where(publishedEntryPredicate("project"))
      .orderBy(asc(localContentEntries.entryPk))
      .limit(limit),
    database
      .select({
        projectEntryPk: properties.projectEntryPk,
        total: count(),
      })
      .from(properties)
      .where(publishedPropertyPredicate())
      .groupBy(properties.projectEntryPk),
  ]);
  const propMap = new Map<number, number>();
  for (const c of propCounts) {
    if (c.projectEntryPk !== null) propMap.set(c.projectEntryPk, c.total);
  }
  return rows.map((r) => mapProjectRow(r, propMap.get(r.entryPk) ?? 0));
}

export async function getProjectBySlug(
  database: LocalDatabase,
  slug: string,
): Promise<{
  project: ProjectDirectoryItem;
  agency: AgencyDirectoryItem | null;
  properties: readonly PublicPropertyCard[];
} | null> {
  const rows = await database
    .select()
    .from(localContentEntries)
    .where(and(publishedEntryPredicate("project"), eq(localContentEntries.slug, slug)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const project = mapProjectRow(row);
  const [relatedProps, agencyRows] = await Promise.all([
    getPropertiesByForeignKey(database, "projectEntryPk", row.entryPk, 24),
    project.agencySlug
      ? database
          .select()
          .from(localContentEntries)
          .where(
            and(
              publishedEntryPredicate("agency"),
              eq(localContentEntries.slug, project.agencySlug),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  return {
    project: { ...project, propertyCount: relatedProps.length },
    agency: agencyRows[0] ? mapAgencyRow(agencyRows[0]) : null,
    properties: relatedProps,
  };
}

export async function listLocationsWithCounts(
  database: LocalDatabase,
  limit = 50,
): Promise<LocationDirectoryItem[]> {
  const [locRows, propRows] = await Promise.all([
    database
      .select()
      .from(localContentEntries)
      .where(publishedEntryPredicate("location"))
      .orderBy(asc(localContentEntries.entryPk))
      .limit(limit),
    database
      .select({
        cityKey: properties.cityKey,
        areaKey: properties.areaKey,
        locationEntryPk: properties.locationEntryPk,
      })
      .from(properties)
      .where(publishedPropertyPredicate()),
  ]);

  return locRows.map((loc) => {
    const mapped = mapLocationRow(loc);
    const matchingCount = propRows.filter(
      (p) =>
        p.locationEntryPk === loc.entryPk ||
        p.cityKey === loc.title ||
        p.areaKey === loc.title,
    ).length;
    return { ...mapped, propertyCount: matchingCount };
  });
}

export async function getLocationBySlug(
  database: LocalDatabase,
  slug: string,
): Promise<{
  location: LocationDirectoryItem;
  properties: readonly PublicPropertyCard[];
  projects: ProjectDirectoryItem[];
  categoryBreakdown: Array<{ propertyType: string; count: number }>;
  otherLocations: LocationDirectoryItem[];
} | null> {
  const allLocations = await listLocationsWithCounts(database, 50);
  const location = allLocations.find((l) => l.slug === slug);
  if (!location) return null;

  const [matchingPropIds, allProjects] = await Promise.all([
    database
      .select({
        propertyPk: properties.propertyPk,
        propertyType: properties.propertyType,
      })
      .from(properties)
      .where(
        and(
          publishedPropertyPredicate(),
          or(
            eq(properties.locationEntryPk, location.entryPk),
            eq(properties.cityKey, location.title),
            eq(properties.areaKey, location.title),
          ),
        ),
      ),
    listProjects(database, 50),
  ]);

  // Load cards by foreign key or city/area match
  const { searchPublicPropertyRows } = await import("./public-property-repository");
  const searchResult = await searchPublicPropertyRows(database, {
    page: 1,
    city: location.title,
    area: null,
    purpose: null,
    propertyType: null,
    category: null,
    minPrice: null,
    maxPrice: null,
    bedrooms: null,
    minAreaSqFt: null,
    maxAreaSqFt: null,
    sort: "default",
  });

  const catMap = new Map<string, number>();
  for (const r of matchingPropIds) {
    const key = r.propertyType ?? "Other";
    catMap.set(key, (catMap.get(key) ?? 0) + 1);
  }
  const categoryBreakdown = Array.from(catMap.entries()).map(
    ([propertyType, countVal]) => ({ propertyType, count: countVal }),
  );

  const projects = allProjects.filter(
    (p) => p.city === location.title || p.area === location.title,
  );

  return {
    location: { ...location, propertyCount: searchResult.totalResults },
    properties: searchResult.items,
    projects,
    categoryBreakdown,
    otherLocations: allLocations.filter((l) => l.slug !== slug).slice(0, 8),
  };
}

export async function listArticles(
  database: LocalDatabase,
  limit = 50,
): Promise<ArticleDirectoryItem[]> {
  const rows = await database
    .select()
    .from(localContentEntries)
    .where(publishedEntryPredicate("editorial"))
    .orderBy(asc(localContentEntries.entryPk))
    .limit(limit);
  return rows.map(mapArticleRow);
}

export async function getArticleBySlug(
  database: LocalDatabase,
  slug: string,
): Promise<{
  article: ArticleDirectoryItem;
  relatedArticles: ArticleDirectoryItem[];
} | null> {
  const all = await listArticles(database, 50);
  const article = all.find((a) => a.slug === slug);
  if (!article) return null;
  return {
    article,
    relatedArticles: all.filter((a) => a.slug !== slug).slice(0, 3),
  };
}
