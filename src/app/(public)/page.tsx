import Link from "next/link";
import type { ReactNode } from "react";
import { CatalogueNotice } from "@/components/catalogue-notice";
import { PropertyCard } from "@/components/public-property-card";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";
import {
  getHomepageProperties,
  type PublicPropertyCard,
} from "@/modules/properties/public-catalog";
import type {
  LocalContentEntrySummary,
  LocalContentListResult,
} from "@/modules/local-content/contracts";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Property marketplace | Find your next place",
  description:
    "Explore owner-managed properties and clearly labeled local demonstration content.",
  robots: {
    index: false,
    follow: false,
  },
};

const PROPERTY_CATEGORIES = [
  {
    title: "Homes",
    kind: "home",
    description: "For sale",
    href: "/properties?purpose=For%20Sale&propertyType=House",
  },
  {
    title: "Plots",
    kind: "plot",
    description: "For sale",
    href: "/properties?purpose=For%20Sale&propertyType=Plot",
  },
  {
    title: "Commercial",
    kind: "commercial",
    description: "For sale",
    href: "/properties?purpose=For%20Sale&propertyType=Commercial",
  },
  {
    title: "Projects",
    kind: "project",
    description: "New launches",
    href: "/projects",
  },
] as const;

type CategoryIconKind = (typeof PROPERTY_CATEGORIES)[number]["kind"];

const CATEGORY_ICON_PATHS: Record<CategoryIconKind, readonly string[]> = {
  home: ["M3.5 10 12 3l8.5 7", "M5.5 9v11h13V9", "M9.5 20v-6h5v6"],
  plot: ["M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z", "M12 10h.01"],
  commercial: [
    "M4 20V5a1 1 0 0 1 1-1h8v16",
    "M13 10h6a1 1 0 0 1 1 1v9",
    "M7 7h3",
    "M7 10h3",
    "M7 13h3",
    "M16 13h1",
  ],
  project: [
    "M5 21V7l7-4v18",
    "M12 21h7V9l-7-2",
    "M8 9h1",
    "M8 12h1",
    "M8 15h1",
  ],
};

function CategoryIcon({ kind }: Readonly<{ kind: CategoryIconKind }>) {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
      viewBox="0 0 24 24"
    >
      {CATEGORY_ICON_PATHS[kind].map((path) => (
        <path d={path} key={path} />
      ))}
    </svg>
  );
}

type HomepageContent = Readonly<{
  locations: LocalContentListResult;
  projects: LocalContentListResult;
  agents: LocalContentListResult;
  agencies: LocalContentListResult;
  articles: LocalContentListResult;
}>;

async function getHomepageContent(): Promise<HomepageContent> {
  const repository = createLocalContentRepository(await getApplicationDatabase());
  const [locations, projects, agents, agencies, articles] = await Promise.all([
    repository.list({ family: "location", page: 1, pageSize: 3 }),
    repository.list({ family: "project", page: 1, pageSize: 3 }),
    repository.list({ family: "agent", page: 1, pageSize: 3 }),
    repository.list({ family: "agency", page: 1, pageSize: 3 }),
    repository.list({ family: "editorial", page: 1, pageSize: 3 }),
  ]);
  return { locations, projects, agents, agencies, articles };
}

function SectionHeading({
  id,
  title,
  description,
  href,
  linkLabel,
}: Readonly<{
  id: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}>) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2
          className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          id={id}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm text-secondary sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {href && linkLabel ? (
        <Link
          className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-accent underline-offset-4 hover:underline"
          href={href}
        >
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function HomeState({
  title,
  children,
  error = false,
}: Readonly<{
  title: string;
  children: ReactNode;
  error?: boolean;
}>) {
  return (
    <div
      className={`rounded-2xl border bg-surface p-5 sm:p-6 ${
        error ? "border-danger" : "border-border"
      }`}
      role={error ? "alert" : "status"}
    >
      <h3
        className={`text-lg font-semibold ${
          error ? "text-danger" : "text-foreground"
        }`}
      >
        {title}
      </h3>
      <p className="mt-2 text-secondary">{children}</p>
    </div>
  );
}

function LocalImagePlaceholder({ label }: Readonly<{ label: string }>) {
  return (
    <div
      aria-label={`No approved image is available for this synthetic ${label} preview`}
      className="mb-4 flex aspect-[16/9] items-center justify-center rounded-xl border border-border bg-surface-subtle px-4 text-center text-sm font-medium text-muted"
      role="img"
    >
      Synthetic preview - no approved image
    </div>
  );
}

function LocalContentCards({
  items,
  familyLabel,
  routePrefix,
  error,
}: Readonly<{
  items: readonly LocalContentEntrySummary[] | null;
  familyLabel: string;
  routePrefix: string;
  error: boolean;
}>) {
  if (error) {
    return (
      <HomeState error title="Local demo content is unavailable">
        The local content database could not be read. Check the development
        database and try again.
      </HomeState>
    );
  }

  if (!items || items.length === 0) {
    return (
      <HomeState title={`No ${familyLabel.toLowerCase()} to show yet`}>
        Synthetic local records will appear here after the local content seed
        script has been run.
      </HomeState>
    );
  }

  return (
    <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.publicId}>
          <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition-shadow hover:shadow-md">
            <LocalImagePlaceholder label={familyLabel.toLowerCase()} />
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">
              Synthetic local preview
            </p>
            <h3 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-foreground">
              {item.title}
            </h3>
            <p className="mt-2 flex-1 text-sm text-secondary">{item.summary}</p>
            <Link
              aria-label={`View ${familyLabel.toLowerCase()}: ${item.title}`}
              className="mt-4 inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline"
              href={`${routePrefix}/${encodeURIComponent(item.slug)}`}
            >
              View {familyLabel.toLowerCase()}
            </Link>
          </article>
        </li>
      ))}
    </ul>
  );
}

function LocationCards({
  items,
  error,
}: Readonly<{
  items: readonly LocalContentEntrySummary[] | null;
  error: boolean;
}>) {
  if (error) {
    return (
      <HomeState error title="Local demo locations are unavailable">
        The local content database could not be read. Check the development
        database and try again.
      </HomeState>
    );
  }

  if (!items || items.length === 0) {
    return (
      <HomeState title="No locations to show yet">
        Synthetic location previews will appear after the local content seed
        script has been run.
      </HomeState>
    );
  }

  return (
    <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
      {items.map((item) => (
        <li key={item.publicId}>
          <Link
            aria-label={`Browse properties in ${item.title}`}
            className="group flex min-h-44 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
            href={`/properties?city=${encodeURIComponent(item.title)}`}
          >
            <div>
              <LocalImagePlaceholder label="location" />
              <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-accent">
                Synthetic location preview
              </span>
              <span className="mt-3 block text-xl font-semibold tracking-tight text-foreground group-hover:text-accent">
                {item.title}
              </span>
              <span className="mt-2 block text-sm text-secondary">
                {item.summary}
              </span>
            </div>
            <span className="mt-4 font-semibold text-accent">Browse properties →</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function FeaturedProperties({
  properties,
  error,
}: Readonly<{
  properties: readonly PublicPropertyCard[] | null;
  error: boolean;
}>) {
  if (error) {
    return (
      <HomeState error title="Properties could not be loaded">
        The property catalogue request did not complete. Please try again later
        or browse all properties.
      </HomeState>
    );
  }

  if (!properties || properties.length === 0) {
    return (
      <HomeState title="No properties to show yet">
        There are no eligible properties in the local catalogue right now.
        Owner-authorized, published properties will appear here when available.
      </HomeState>
    );
  }

  return (
    <ul className="grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {properties.map((property) => (
        <li key={property.publicId}>
          <PropertyCard property={property} />
        </li>
      ))}
    </ul>
  );
}

function HomeSearch() {
  return (
    <form
      action="/properties"
      className="mx-auto mt-12 grid max-w-4xl gap-2 rounded-2xl border border-border bg-surface p-3 text-foreground shadow-lg sm:mt-9 sm:gap-3 sm:p-4"
      method="get"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <label className="sr-only" htmlFor="home-city">
          City or locality
        </label>
        <input
          autoComplete="address-level2"
          className="min-h-12 w-full rounded-xl border border-border bg-background px-4 text-foreground placeholder:text-muted"
          id="home-city"
          maxLength={120}
          name="city"
          placeholder="Search a city or locality"
          type="search"
        />
        <button
          aria-label="Search properties"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 font-semibold text-accent-contrast transition-opacity hover:opacity-90 sm:px-6"
          type="submit"
        >
          Find
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="sr-only" htmlFor="home-purpose">
            Looking to
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground sm:min-h-11"
            defaultValue=""
            id="home-purpose"
            name="purpose"
          >
            <option value="">Buy or rent</option>
            <option value="For Sale">Buy</option>
            <option value="For Rent">Rent</option>
          </select>
        </div>
        <div>
          <label className="sr-only" htmlFor="home-property-type">
            Property type
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground sm:min-h-11"
            defaultValue=""
            id="home-property-type"
            name="propertyType"
          >
            <option value="">Any type</option>
            <option value="House">House</option>
            <option value="Apartment">Apartment</option>
            <option value="Plot">Plot</option>
            <option value="Commercial">Commercial</option>
          </select>
        </div>
      </div>
    </form>
  );
}

export default async function HomePage() {
  const [propertyResult, contentResult] = await Promise.allSettled([
    getHomepageProperties(),
    getHomepageContent(),
  ]);
  const properties =
    propertyResult.status === "fulfilled" ? propertyResult.value : null;
  const content =
    contentResult.status === "fulfilled" ? contentResult.value : null;

  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-2 py-2 sm:gap-8 sm:px-6 sm:py-7 lg:px-6"
      id="main-content"
      tabIndex={-1}
    >
      <section
        aria-labelledby="home-title"
        className="home-hero relative overflow-hidden rounded-2xl px-4 py-5 shadow-sm sm:rounded-3xl sm:px-9 sm:pt-12 sm:pb-11 lg:px-12"
        data-home-section="hero-search"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full border-[36px] border-white/10 sm:-right-28 sm:-top-36 sm:size-96 sm:border-[48px]"
        />
        <div className="relative mx-auto max-w-5xl text-center">
          <h1
            className="text-lg font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]"
            id="home-title"
          >
            Find a <span className="home-hero-highlight">place</span> that feels like yours.
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-xs opacity-90 sm:mt-3 sm:text-base">
            Explore available properties and local discovery resources.
          </p>
          <nav
            aria-label="Quick search links"
            className="mx-auto mt-3 flex w-full max-w-[14rem] items-center gap-1 rounded-xl border border-white/30 bg-white/10 p-1 sm:mt-4 sm:max-w-[18rem]"
          >
            <Link
              className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              href="/properties?purpose=For%20Sale"
            >
              Buy
            </Link>
            <Link
              className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              href="/properties?purpose=For%20Rent"
            >
              Rent
            </Link>
            <Link
              className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              href="/agents"
            >
              Agents
            </Link>
          </nav>
          <HomeSearch />
        </div>
      </section>

      <section
        aria-labelledby="home-categories-title"
        className="rounded-2xl border border-border bg-surface p-2 shadow-sm sm:p-4"
        data-home-section="property-categories"
      >
        <h2 className="sr-only" id="home-categories-title">
          Property categories
        </h2>
        <ul className="grid list-none grid-cols-4 gap-0 p-0">
          {PROPERTY_CATEGORIES.map((category, index) => (
            <li className="min-w-0" key={category.kind}>
              <Link
                className={`group flex h-full min-h-24 flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition-colors hover:bg-surface-subtle sm:min-h-32 sm:px-2 ${
                  index < PROPERTY_CATEGORIES.length - 1
                    ? "border-r border-border"
                    : ""
                }`}
                href={category.href}
              >
                <span
                  aria-hidden="true"
                  className="grid size-9 place-items-center rounded-full bg-surface-subtle text-secondary transition-colors group-hover:bg-accent group-hover:text-accent-contrast sm:size-10"
                >
                  <CategoryIcon kind={category.kind} />
                </span>
                <span className="mt-1 whitespace-nowrap text-[11px] font-semibold text-foreground sm:mt-2 sm:text-sm">
                  {category.title}
                </span>
                <span className="whitespace-nowrap text-[9px] text-secondary sm:text-xs">
                  {category.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="featured-properties-title"
        className="scroll-mt-24"
        data-home-section="featured-properties"
      >
        <SectionHeading
          description="Only owner-authorized and published catalogue records are shown."
          href="/properties"
          id="featured-properties-title"
          linkLabel="View all properties"
          title="Featured properties"
        />
        <div className="mt-4">
          <CatalogueNotice />
        </div>
        <div className="mt-5">
          <FeaturedProperties
            error={propertyResult.status === "rejected"}
            properties={properties}
          />
        </div>
      </section>

      <section
        aria-labelledby="popular-locations-title"
        className="scroll-mt-24"
        data-home-section="popular-locations"
      >
        <SectionHeading
          description="Choose a place to view any matching catalogue properties. No listing counts or market claims are shown."
          id="popular-locations-title"
          title="Popular locations"
        />
        <div className="mt-5">
          <LocationCards
            error={contentResult.status === "rejected"}
            items={content?.locations.items ?? null}
          />
        </div>
      </section>

      <section
        aria-labelledby="new-projects-title"
        className="scroll-mt-24"
        data-home-section="new-projects"
      >
        <SectionHeading
          description="Synthetic project entries for local layout and route testing."
          href="/projects"
          id="new-projects-title"
          linkLabel="View all projects"
          title="New projects"
        />
        <div className="mt-5">
          <LocalContentCards
            error={contentResult.status === "rejected"}
            familyLabel="Project"
            items={content?.projects.items ?? null}
            routePrefix="/projects"
          />
        </div>
      </section>

      <section
        aria-labelledby="featured-professionals-title"
        className="scroll-mt-24"
        data-home-section="featured-agents-agencies"
      >
        <SectionHeading
          description="Fictional profiles only. No identity, agency, or verification claims are represented."
          id="featured-professionals-title"
          title="Featured agents & agencies"
        />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 text-lg font-semibold text-foreground">Agents</h3>
            <LocalContentCards
              error={contentResult.status === "rejected"}
              familyLabel="Agent"
              items={content?.agents.items ?? null}
              routePrefix="/agents"
            />
          </div>
          <div>
            <h3 className="mb-4 text-lg font-semibold text-foreground">Agencies</h3>
            <LocalContentCards
              error={contentResult.status === "rejected"}
              familyLabel="Agency"
              items={content?.agencies.items ?? null}
              routePrefix="/agencies"
            />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="latest-articles-title"
        className="scroll-mt-24"
        data-home-section="latest-articles"
      >
        <SectionHeading
          description="Original sample editorial entries, clearly identified as synthetic."
          href="/articles"
          id="latest-articles-title"
          linkLabel="View all articles"
          title="Latest articles"
        />
        <div className="mt-5">
          <LocalContentCards
            error={contentResult.status === "rejected"}
            familyLabel="Article"
            items={content?.articles.items ?? null}
            routePrefix="/articles"
          />
        </div>
      </section>

      <section
        aria-labelledby="home-cta-title"
        className="scroll-mt-24 rounded-3xl border border-border bg-surface-subtle px-5 py-8 sm:px-9 sm:py-10"
        data-home-section="cta"
      >
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent">
              Start exploring
            </p>
            <h2
              className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              id="home-cta-title"
            >
              Your next search starts here.
            </h2>
            <p className="mt-2 max-w-2xl text-secondary">
              Browse eligible properties or explore synthetic location guides.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-5 font-semibold text-accent-contrast transition-opacity hover:opacity-90"
              href="/properties"
            >
              Browse properties
            </Link>
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-surface px-5 font-semibold text-foreground transition-colors hover:bg-background"
              href="/cities"
            >
              Explore locations
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
