import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogueNotice } from "@/components/catalogue-notice";
import { PropertyCard } from "@/components/public-property-card";
import { StatePanel } from "@/components/state-panel";
import {
  parsePublicPropertySearchParams,
  searchPublicProperties,
  type PublicPropertySearch,
  type PublicSearchParams,
  type PublicSearchPage,
} from "@/modules/properties/public-catalog";

const EMPTY_SEARCH: PublicPropertySearch = {
  page: 1,
  city: null,
  purpose: null,
  propertyType: null,
};

type PropertiesPageProps = Readonly<{
  searchParams: Promise<PublicSearchParams>;
}>;

export async function generateMetadata({
  searchParams,
}: PropertiesPageProps): Promise<Metadata> {
  await searchParams;

  return {
    title: "Properties",
    description: "Search properties in the local demonstration catalogue.",
    robots: {
      index: false,
      follow: false,
    },
  };
}

function pageHref(search: PublicPropertySearch, page: number): string {
  const query = new URLSearchParams();
  if (search.city) query.set("city", search.city);
  if (search.purpose) query.set("purpose", search.purpose);
  if (search.propertyType) query.set("propertyType", search.propertyType);
  if (page > 1) query.set("page", String(page));

  const queryString = query.toString();
  return queryString ? `/properties?${queryString}` : "/properties";
}

function PropertySearchForm({
  page,
  search,
  invalidReason,
}: Readonly<{
  page: PublicSearchPage;
  search: PublicPropertySearch;
  invalidReason: string | null;
}>) {
  const unavailableSelections = [
    search.city && !page.filters.cities.includes(search.city)
      ? "city"
      : null,
    search.purpose && !page.filters.purposes.includes(search.purpose)
      ? "purpose"
      : null,
    search.propertyType &&
    !page.filters.propertyTypes.includes(search.propertyType)
      ? "property type"
      : null,
  ].filter((selection): selection is string => selection !== null);

  return (
    <section
      aria-labelledby="search-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2
          className="text-xl font-semibold tracking-tight text-foreground"
          id="search-heading"
        >
          Refine your search
        </h2>
        <p className="mt-1 text-sm text-secondary">
          Choose from fields currently supported by the catalogue.
        </p>
      </div>
      {invalidReason ? (
        <p
          className="mt-3 rounded-lg border border-danger bg-surface px-4 py-3 text-sm text-danger"
          role="alert"
        >
          Search could not be applied: {invalidReason}
        </p>
      ) : null}
      {unavailableSelections.length > 0 ? (
        <p className="mt-3 text-sm text-secondary">
          One or more selected filters are not currently available. Choose
          another option or{" "}
          <Link className="font-semibold text-accent underline" href="/properties">
            clear your search
          </Link>
          .
        </p>
      ) : null}
      <form action="/properties" className="mt-5" method="get">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              className="block text-sm font-medium text-foreground"
              htmlFor="city"
            >
              City
            </label>
            <select
              className="mt-1 min-h-12 w-full rounded-xl border border-border bg-background px-3 text-foreground"
              defaultValue={
                page.filters.cities.includes(search.city ?? "")
                  ? (search.city ?? "")
                  : ""
              }
              id="city"
              name="city"
            >
              <option value="">Any city</option>
              {page.filters.cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-foreground"
              htmlFor="purpose"
            >
              Purpose
            </label>
            <select
              className="mt-1 min-h-12 w-full rounded-xl border border-border bg-background px-3 text-foreground"
              defaultValue={
                page.filters.purposes.includes(search.purpose ?? "")
                  ? (search.purpose ?? "")
                  : ""
              }
              id="purpose"
              name="purpose"
            >
              <option value="">Any purpose</option>
              {page.filters.purposes.map((purpose) => (
                <option key={purpose} value={purpose}>
                  {purpose}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-foreground"
              htmlFor="propertyType"
            >
              Property type
            </label>
            <select
              className="mt-1 min-h-12 w-full rounded-xl border border-border bg-background px-3 text-foreground"
              defaultValue={
                page.filters.propertyTypes.includes(search.propertyType ?? "")
                  ? (search.propertyType ?? "")
                  : ""
              }
              id="propertyType"
              name="propertyType"
            >
              <option value="">Any property type</option>
              {page.filters.propertyTypes.map((propertyType) => (
                <option key={propertyType} value={propertyType}>
                  {propertyType}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-3">
            <button
              className="min-h-12 flex-1 rounded-xl bg-accent px-4 py-2 font-semibold text-accent-contrast transition-opacity hover:opacity-90"
              type="submit"
            >
              Search
            </button>
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-4 font-medium text-foreground no-underline transition-colors hover:bg-surface-subtle"
              href="/properties"
            >
              Clear
            </Link>
          </div>
        </div>
      </form>
    </section>
  );
}

async function SearchResults({
  searchParams,
}: Readonly<{ searchParams: Promise<PublicSearchParams> }>) {
  const rawSearchParams = await searchParams;
  const parsed = parsePublicPropertySearchParams(rawSearchParams);
  const search = parsed.success ? parsed.data : EMPTY_SEARCH;
  const results = await searchPublicProperties(search);

  return (
    <>
      <PropertySearchForm
        invalidReason={parsed.success ? null : parsed.reason}
        page={results}
        search={search}
      />
      {parsed.success ? (
        <section
          aria-labelledby="results-heading"
          className="mt-10"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                className="text-2xl font-semibold tracking-tight text-foreground"
                id="results-heading"
              >
                Search results
              </h2>
              <p className="mt-1 text-sm text-secondary">
                {results.totalResults === 0
                  ? "No eligible properties match these filters."
                  : `${results.totalResults} ${
                      results.totalResults === 1 ? "property" : "properties"
                    } found`}
              </p>
            </div>
          </div>
          {results.items.length > 0 ? (
            <>
              <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {results.items.map((property) => (
                  <li key={property.publicId}>
                    <PropertyCard property={property} />
                  </li>
                ))}
              </ul>
              {results.totalPages > 1 ? (
                <nav
                  aria-label="Property results pages"
                  className="mt-8 flex flex-wrap items-center justify-center gap-2"
                >
                  {results.page > 1 ? (
                    <Link
                      aria-label="Go to previous page of properties"
                      className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 font-medium text-foreground no-underline hover:bg-surface-subtle"
                      href={pageHref(search, results.page - 1)}
                      rel="prev"
                    >
                      Previous
                    </Link>
                  ) : null}
                  <span
                    aria-current="page"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-accent px-3 font-semibold text-accent-contrast"
                  >
                    {results.page}
                    <span className="sr-only">, current page</span>
                  </span>
                  {results.page < results.totalPages ? (
                    <Link
                      aria-label="Go to next page of properties"
                      className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 font-medium text-foreground no-underline hover:bg-surface-subtle"
                      href={pageHref(search, results.page + 1)}
                      rel="next"
                    >
                      Next
                    </Link>
                  ) : null}
                  <span className="ml-2 text-sm text-secondary">
                    of {results.totalPages}
                  </span>
                </nav>
              ) : null}
            </>
          ) : (
            <div className="mt-5">
              <StatePanel title="No matching properties">
                Try changing or clearing one or more search filters.
              </StatePanel>
            </div>
          )}
        </section>
      ) : (
        <div className="mt-8">
          <StatePanel title="Search needs attention">
            Correct the search parameters above, or clear your search to see
            all eligible properties.
          </StatePanel>
        </div>
      )}
    </>
  );
}

function ResultsLoading() {
  return (
    <div aria-busy="true" className="mt-8" role="status">
      <p className="text-secondary">Loading eligible properties and search options…</p>
      <span className="sr-only">Property results are loading.</span>
    </div>
  );
}

export default function PropertiesPage({ searchParams }: PropertiesPageProps) {
  return (
    <main
      className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent">
          Property discovery
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Properties
        </h1>
        <p className="mt-3 text-secondary">
          Search eligible catalogue records by city, purpose, and property type.
        </p>
        <div className="mt-5">
          <CatalogueNotice />
        </div>
      </header>
      <div className="mt-8">
        <Suspense fallback={<ResultsLoading />}>
          <SearchResults searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
