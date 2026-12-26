import Link from "next/link";
import { desc, isNull, isNotNull } from "drizzle-orm";
import { logoutAdminAction } from "@/app/admin/actions";
import { restorePropertyAction } from "@/app/admin/property-actions";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { properties } from "@/lib/db/schema";
import { requireAdminCapability } from "@/lib/auth/require-admin-capability";

const notices: Record<string, string> = {
  created: "Draft created.",
  archived: "Property archived. Its record and image history were retained.",
  restored: "Property restored as a private draft.",
};

const errors: Record<string, string> = {
  "not-found": "The requested property is no longer available.",
};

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

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
            Private administration
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Property dashboard
          </h1>
        </div>
        <form action={logoutAdminAction}>
          <button className="min-h-11 rounded-lg border border-border px-4 font-semibold" type="submit">
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-2 max-w-prose text-secondary">
        Manage owner-provided records separately from the read-only buyer website.
      </p>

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

      <section aria-label="Property totals" className="mt-7 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-secondary">Active properties</p>
          <p className="mt-2 text-3xl font-semibold">{allActive.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-secondary">Drafts</p>
          <p className="mt-2 text-3xl font-semibold">{draftCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-secondary">Published</p>
          <p className="mt-2 text-3xl font-semibold">{publishedCount}</p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">
          {showArchived ? "Archived properties" : "Properties"}
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold no-underline"
            href={showArchived ? "/admin" : "/admin?archived=1"}
          >
            {showArchived ? "View active" : "View archived"}
          </Link>
          {!showArchived && (
            <Link
              className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-semibold text-accent-contrast no-underline"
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
              : "Create a private draft to begin managing the local catalogue."}
          </StatePanel>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {listing.map((property) => (
            <li
              className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5"
              key={property.publicId}
            >
              <div className="min-w-0">
                <h3 className="truncate text-lg font-semibold">
                  {property.title || "Untitled draft"}
                </h3>
                <p className="mt-1 text-sm text-secondary">
                  {[property.cityKey, property.propertyType, property.availabilityState]
                    .filter(Boolean)
                    .join(" · ") || "No location or availability entered"}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {property.deletedAt ? "Archived" : property.publicationState}
                </p>
              </div>
              {property.deletedAt ? (
                <form action={restorePropertyAction.bind(null, property.publicId)}>
                  <button className="min-h-11 rounded-lg border border-border px-4 font-semibold" type="submit">
                    Restore as draft
                  </button>
                </form>
              ) : (
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 font-semibold no-underline"
                  href={`/admin/properties/${encodeURIComponent(property.publicId)}/edit`}
                >
                  Manage
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
