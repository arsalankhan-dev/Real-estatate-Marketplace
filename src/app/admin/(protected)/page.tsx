import Link from "next/link";
import { desc, isNull, isNotNull } from "drizzle-orm";
import { logoutAdminAction } from "@/app/admin/actions";
import { restorePropertyAction } from "@/app/admin/property-actions";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { localContentEntries, properties } from "@/lib/db/schema";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";

const notices: Record<string, string> = {
  created: "Draft created.",
  archived: "Property archived. Its record and image history were retained.",
  restored: "Property restored as a private draft.",
};

const errors: Record<string, string> = {
  "not-found": "The requested property is no longer available.",
};

function AdminMetric({
  label,
  value,
}: Readonly<{ label: string; value: number }>) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
      <p className="text-sm font-medium text-secondary">{label}</p>
      <p className="display-heading mt-2 text-4xl text-foreground">{value}</p>
    </div>
  );
}

export const metadata = {
  title: "Admin dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminHomePage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ archived?: string; error?: string; notice?: string }>;
}>) {
  await requireAdminCapability("properties:read");
  const query = await searchParams;
  const showArchived = query.archived === "1";
  const database = await getApplicationDatabase();
  const listing = await database
    .select({
      publicId: properties.publicId,
      title: properties.title,
      propertyType: properties.propertyType,
      cityKey: properties.cityKey,
      publicationState: properties.publicationState,
      availabilityState: properties.availabilityState,
      updatedAt: properties.updatedAt,
      deletedAt: properties.deletedAt,
    })
    .from(properties)
    .where(showArchived ? isNotNull(properties.deletedAt) : isNull(properties.deletedAt))
    .orderBy(desc(properties.updatedAt));
  const allActive = await database
    .select({ publicationState: properties.publicationState })
    .from(properties)
    .where(isNull(properties.deletedAt));
  const draftCount = allActive.filter((item) => item.publicationState === "draft").length;
  const publishedCount = allActive.filter((item) => item.publicationState === "published").length;
  const contentEntries = await database
    .select({
      publicationState: localContentEntries.publicationState,
    })
    .from(localContentEntries);
  const publishedContentCount = contentEntries.filter(
    (item) => item.publicationState === "published",
  ).length;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Private administration</p>
          <h1 className="display-heading mt-2 text-4xl leading-tight text-foreground sm:text-5xl">
            Properties
          </h1>
          <p className="mt-3 max-w-prose text-sm leading-6 text-secondary">
            Manage owner-provided records separately from the public marketplace.
          </p>
        </div>
        <form action={logoutAdminAction}>
          <button className="min-h-11 rounded-lg border border-border px-4 font-semibold transition-colors hover:border-accent hover:text-accent" type="submit">
            Sign out
          </button>
        </form>
      </div>

      {query.notice && (
        <div className="mt-6">
          <StatePanel announcement="status" title="Update complete">
            {notices[query.notice] ?? "The property list was updated."}
          </StatePanel>
        </div>
      )}
      {query.error && (
        <div className="mt-6">
          <StatePanel announcement="alert" title="Action could not be completed" tone="error">
            {errors[query.error] ?? "The requested action could not be completed."}
          </StatePanel>
        </div>
      )}

      <section aria-label="Property totals" className="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4">
        <AdminMetric label="Active properties" value={allActive.length} />
        <AdminMetric label="Drafts" value={draftCount} />
        <AdminMetric label="Published" value={publishedCount} />
      </section>

      <section
        aria-label="Content workspace"
        className="mt-4 grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
      >
        <div>
          <p className="eyebrow">Directory & editorial management</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {publishedContentCount} published directory & editorial entries
          </p>
          <p className="mt-1 text-sm text-secondary">
            Manage agents, agencies, projects, locations, and articles.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { family: "agent", label: "Agents" },
              { family: "agency", label: "Agencies" },
              { family: "project", label: "Projects" },
              { family: "editorial", label: "Articles" },
              { family: "location", label: "Locations" },
            ].map((item) => (
              <Link
                className="inline-flex min-h-9 items-center rounded-md border border-border bg-surface-subtle px-3 text-xs font-semibold text-foreground no-underline hover:border-accent hover:text-accent"
                href={`/admin/content?family=${item.family}`}
                key={item.family}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
          href="/admin/content"
        >
          Open content workspace
        </Link>
      </section>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="eyebrow">Listing management</p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">
            {showArchived ? "Archived properties" : "All properties"}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
            href={showArchived ? "/admin" : "/admin?archived=1"}
          >
            {showArchived ? "View active" : "View archived"}
          </Link>
          {!showArchived && (
            <Link
              className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-semibold text-accent-contrast no-underline hover:text-accent-contrast"
              href="/admin/properties/new"
            >
              Add property
            </Link>
          )}
        </div>
      </div>

      {listing.length === 0 ? (
        <div className="mt-4">
          <StatePanel title={showArchived ? "No archived properties" : "No properties yet"}>
            {showArchived
              ? "Archived records will appear here and can be restored as drafts."
              : "Create a private draft to begin managing owner-provided property records."}
          </StatePanel>
        </div>
      ) : (
        <ul className="mt-2 grid list-none p-0">
          {listing.map((property) => (
            <li
              className="grid gap-4 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              key={property.publicId}
            >
              <div className="min-w-0">
                <h3 className="truncate font-serif text-xl font-medium text-foreground sm:text-2xl">
                  {property.title || "Untitled draft"}
                </h3>
                <p className="mt-2 text-sm text-secondary">
                  {[property.cityKey, property.propertyType, property.availabilityState]
                    .filter(Boolean)
                    .join(" · ") || "No location or availability entered"}
                </p>
                <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted">
                  {property.deletedAt ? "Archived" : property.publicationState}
                  <span className="px-2" aria-hidden="true">·</span>
                  Reference {property.publicId}
                </p>
              </div>
              {property.deletedAt ? (
                <form action={restorePropertyAction.bind(null, property.publicId)}>
                  <button className="min-h-11 w-full rounded-lg border border-border px-4 font-semibold transition-colors hover:border-accent hover:text-accent sm:w-auto" type="submit">
                    Restore as draft
                  </button>
                </form>
              ) : (
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
                  href={`/admin/properties/${encodeURIComponent(property.publicId)}/edit`}
                >
                  Edit property
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
