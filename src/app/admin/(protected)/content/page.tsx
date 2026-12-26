import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listLocalContentAction } from "./actions";
import { ContentList, FocusReturn } from "./content-list";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import {
  OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES,
  type OwnerSuppliedLocalContentFamily,
} from "@/modules/local-content/contracts";
import { isOwnerSuppliedFamily } from "@/modules/local-content/validation";

export const metadata: Metadata = {
  title: "Content management",
  robots: { index: false, follow: false },
};

const familyLabels: Record<OwnerSuppliedLocalContentFamily, string> = {
  project: "Projects",
  developer: "Developers",
  agent: "Agents",
  agency: "Agencies",
  location: "Cities, areas and societies",
  editorial: "Articles and guides",
  author: "Authors",
  information: "Information and homepage copy",
};

type SearchParameters = Readonly<{
  family?: string;
  archived?: string;
}>;

async function ContentCollection({
  searchParams,
  canWrite,
}: Readonly<{
  searchParams: Promise<SearchParameters>;
  canWrite: boolean;
}>) {
  const query = await searchParams;
  const hasInvalidFamily =
    query.family !== undefined && !isOwnerSuppliedFamily(query.family);
  const hasInvalidArchiveFlag =
    query.archived !== undefined && query.archived !== "1";

  if (hasInvalidFamily || hasInvalidArchiveFlag) {
    return (
      <StatePanel
        announcement="alert"
        title="Content filters could not be applied"
        tone="error"
      >
        Choose a listed content family and use the provided archive control.
      </StatePanel>
    );
  }

  const family = isOwnerSuppliedFamily(query.family)
    ? query.family
    : undefined;
  const includeArchived = query.archived === "1";
  const result = await listLocalContentAction({
    ...(family ? { family } : {}),
    includeArchived,
  });

  if (!result.success) {
    return (
      <StatePanel
        announcement={result.error === "unauthorized" ? undefined : "alert"}
        title={
          result.error === "unauthorized"
            ? "Content access is not available"
            : "Content could not be loaded"
        }
        tone={result.error === "unauthorized" ? "forbidden" : "error"}
      >
        {result.error === "unauthorized"
          ? "The content:read capability is required to view owner-supplied content."
          : "The owner-supplied content list is unavailable. Retry the request or return to the workspace."}
      </StatePanel>
    );
  }

  return (
    <>
      <form
        className="mt-6 grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
        method="get"
      >
        <label className="grid gap-2 font-medium" htmlFor="content-family-filter">
          Family
          <select
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-foreground"
            defaultValue={family ?? ""}
            id="content-family-filter"
            name="family"
          >
            <option value="">All owner-supplied families</option>
            {OWNER_SUPPLIED_LOCAL_CONTENT_FAMILIES.map((value) => (
              <option key={value} value={value}>
                {familyLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 font-medium">
          <input
            defaultChecked={includeArchived}
            name="archived"
            type="checkbox"
            value="1"
          />
          Include archived
        </label>
        <button
          className="min-h-11 rounded-lg border border-border px-4 font-semibold"
          type="submit"
        >
          Apply filters
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <FocusReturn fallbackId="content-collection-heading" />
        <h2
          className="text-xl font-semibold"
          id="content-collection-heading"
          tabIndex={-1}
        >
          {includeArchived ? "Owner-supplied content, including archived" : "Owner-supplied content"}
        </h2>
        {canWrite ? (
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 font-semibold text-accent-contrast no-underline"
            href="/admin/content/new"
          >
            Create entry
          </Link>
        ) : null}
      </div>

      {result.entries.length === 0 ? (
        <div className="mt-4">
          <StatePanel title="No owner-supplied content in this view">
            {family
              ? `No ${familyLabels[family].toLowerCase()} entries match these filters.`
              : "No owner-supplied entries match these filters. Create an entry when you have authorized content to manage."}
          </StatePanel>
        </div>
      ) : (
        <div className="mt-4">
          <ContentList
            canWrite={canWrite}
            entries={result.entries}
          />
        </div>
      )}
    </>
  );
}

export default async function ContentAdminPage({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParameters> }>) {
  const authState = await getAdminAuthState();
  if (
    authState.status !== "authenticated" ||
    !hasAdminCapability(authState.principal, "content:read")
  ) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <StatePanel
          headingLevel="h1"
          title="Content access denied"
          tone="forbidden"
        >
          The content:read capability is required. No owner-supplied records were returned.
        </StatePanel>
      </div>
    );
  }

  const canWrite = hasAdminCapability(authState.principal, "content:write");
  return (
    <div className="admin-content-boundary mx-auto w-full max-w-5xl">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
          Private administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Content workspace
        </h1>
        <p className="mt-2 max-w-prose text-secondary">
          Manage local owner-supplied content separately from property records,
          synthetic demonstrations and public website routes.
        </p>
      </header>
      <Suspense
        fallback={
          <div className="mt-6">
            <StatePanel announcement="status" title="Loading content">
              The owner-supplied content list is being loaded.
            </StatePanel>
          </div>
        }
      >
        <ContentCollection canWrite={canWrite} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
