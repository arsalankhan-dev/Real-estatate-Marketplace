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
    description: "Search residential, commercial, plot, and rental properties across Pakistan.",
    robots: {
      index: false,
      follow: false,
    },
  };
}

function pageHref(search: PublicPropertySearch, page: number): string {
  const query = new URLSearchParams();
  if (search.city) query.set("city", search.city);
  if (search.area) query.set("area", search.area);
  if (search.purpose) query.set("purpose", search.purpose);
  if (search.propertyType) query.set("propertyType", search.propertyType);
  if (search.category) query.set("category", search.category);
  if (search.minPrice !== null) query.set("minPrice", String(search.minPrice));
  if (search.maxPrice !== null) query.set("maxPrice", String(search.maxPrice));
  if (search.bedrooms !== null) query.set("bedrooms", String(search.bedrooms));
  if (search.minAreaSqFt !== null) query.set("minAreaSqFt", String(search.minAreaSqFt));
  if (search.maxAreaSqFt !== null) query.set("maxAreaSqFt", String(search.maxAreaSqFt));
  if (search.sort !== "default") query.set("sort", search.sort);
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
  return (
    <section
      aria-labelledby="search-heading"
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2
          className="font-serif text-2xl font-medium tracking-tight text-foreground"
          id="search-heading"
        >
          Refine your search
        </h2>
        <p className="text-sm text-secondary">
          Filter by city, area, purpose, category, budget, bedrooms, and size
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
      <form action="/properties" className="mt-5 grid gap-4" method="get">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="city">
              City
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.city ?? ""}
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
            <label className="block text-xs font-semibold text-secondary" htmlFor="area">
              Area / Sector
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.area ?? ""}
              id="area"
              name="area"
            >
              <option value="">Any area</option>
              {page.filters.areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="purpose">
              Purpose
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.purpose ?? ""}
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
            <label className="block text-xs font-semibold text-secondary" htmlFor="propertyType">
              Property type
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.propertyType ?? ""}
              id="propertyType"
              name="propertyType"
            >
              <option value="">Any type</option>
              {page.filters.propertyTypes.map((propertyType) => (
                <option key={propertyType} value={propertyType}>
                  {propertyType}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="category">
              Category
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.category ?? ""}
              id="category"
              name="category"
            >
              <option value="">All categories</option>
              {page.filters.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="bedrooms">
              Min Bedrooms
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.bedrooms !== null ? String(search.bedrooms) : ""}
              id="bedrooms"
              name="bedrooms"
            >
              <option value="">Any</option>
              {page.filters.bedrooms.map((b) => (
                <option key={b} value={String(b)}>
                  {b}+ Beds
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="minPrice">
              Min Price (PKR)
            </label>
            <input
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.minPrice !== null ? String(search.minPrice) : ""}
              id="minPrice"
              min={0}
              name="minPrice"
              placeholder="e.g. 20000000"
              type="number"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="maxPrice">
              Max Price (PKR)
            </label>
            <input
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.maxPrice !== null ? String(search.maxPrice) : ""}
              id="maxPrice"
              min={0}
              name="maxPrice"
              placeholder="e.g. 100000000"
              type="number"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-secondary" htmlFor="sort">
              Sort by
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              defaultValue={search.sort}
              id="sort"
              name="sort"
            >
              <option value="default">Featured order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="area_desc">Area: Largest first</option>
              <option value="newest">Newest first</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground no-underline transition-colors hover:bg-surface-subtle"
            href="/properties"
          >
            Clear filters
          </Link>
          <button
            className="min-h-11 rounded-lg bg-accent px-6 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90"
            type="submit"
          >
            Search properties
          </button>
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
              <h2 className="display-heading text-3xl text-foreground sm:text-4xl" id="results-heading">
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
              <ul className="mt-6 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-2 xl:grid-cols-3">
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
    <div aria-busy="true" className="mt-8 grid gap-4" role="status">
      <p className="text-sm text-secondary">Loading properties and search options…</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4" key={item}>
            <div className="aspect-[4/3] animate-pulse rounded-lg bg-surface-subtle" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-surface-subtle" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-surface-subtle" />
          </div>
        ))}
      </div>
      <span className="sr-only">Property results are loading.</span>
    </div>
  );
}

export default function PropertiesPage({ searchParams }: PropertiesPageProps) {
  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Property discovery</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl lg:text-6xl">
          Find a property
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-secondary">
          Explore approved homes, apartments, commercial spaces, and plots across Pakistan.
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
