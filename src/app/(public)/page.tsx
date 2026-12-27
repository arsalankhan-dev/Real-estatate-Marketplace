import Link from "next/link";
import type { ReactNode } from "react";
import Image from "next/image";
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
  description: "Explore property listings and locations across Pakistan.",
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
      className={`rounded-2xl border bg-surface p-6 sm:p-8 ${
        error ? "border-danger" : "border-border"
      }`}
      role={error ? "alert" : "status"}
    >
      <h3
        className={`font-serif text-xl font-medium tracking-tight ${
          error ? "text-danger" : "text-foreground"
        }`}
      >
        {title}
      </h3>
      <p className="mt-2 text-secondary">{children}</p>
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
    <ul className="grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.publicId}>
          <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-accent/50 sm:p-6">
            <p className="eyebrow">
              {familyLabel} · Synthetic preview
            </p>
            <h3 className="mt-3 font-serif text-xl font-medium leading-snug tracking-tight text-foreground sm:text-2xl">
              {item.title}
            </h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-secondary">{item.summary}</p>
            <Link
              aria-label={`View ${familyLabel.toLowerCase()}: ${item.title}`}
              className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-accent underline-offset-4 hover:underline"
              href={`${routePrefix}/${encodeURIComponent(item.slug)}`}
            >
              Explore {familyLabel.toLowerCase()}
              <span aria-hidden="true">→</span>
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
    <ul className="grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-3">
      {items.map((item) => (
        <li key={item.publicId}>
          <Link
            aria-label={`Browse properties in ${item.title}`}
            className="group flex min-h-44 flex-col justify-between rounded-2xl border border-border bg-surface p-6 text-foreground no-underline transition-colors hover:border-accent/50"
            href={`/properties?city=${encodeURIComponent(item.title)}`}
          >
            <div>
              <span className="eyebrow">
                Location · Synthetic preview
              </span>
              <span className="mt-4 block font-serif text-2xl font-medium tracking-tight text-foreground group-hover:text-accent">
                {item.title}
              </span>
              <span className="mt-2 block text-sm leading-6 text-secondary">
                {item.summary}
              </span>
            </div>
            <span className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-accent">
              Browse properties <span aria-hidden="true">→</span>
            </span>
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
      className="mt-8 grid gap-4 rounded-2xl border border-border bg-surface p-4 text-foreground sm:mt-9 sm:p-5"
      method="get"
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="grid min-w-0 gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-city">
            City or locality
          </label>
          <input
            autoComplete="address-level2"
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted"
            id="home-city"
            maxLength={120}
            name="city"
            placeholder="e.g. Islamabad"
            type="search"
          />
        </div>
        <button
          className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90"
          type="submit"
        >
          Search properties
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-purpose">
            Looking to
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-foreground"
            defaultValue=""
            id="home-purpose"
            name="purpose"
          >
            <option value="">Buy or rent</option>
            <option value="For Sale">Buy</option>
            <option value="For Rent">Rent</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-property-type">
            Property type
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-foreground"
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
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-0 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <section
        aria-labelledby="home-title"
        className="home-hero relative isolate min-h-[44rem] bg-[#111c17] sm:min-h-[40rem] lg:min-h-[36rem]"
        data-home-section="hero-search"
      >
        <figure className="absolute inset-y-0 left-1/2 z-0 m-0 w-screen -translate-x-1/2">
          <Image
            alt="Contemporary home set among mature trees at dusk"
            className="object-cover object-center"
            fill
            preload
            sizes="(min-width: 1024px) 90vw, 100vw"
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85"
            unoptimized
          />
          <div aria-hidden="true" className="home-hero-overlay absolute inset-0" />
          <figcaption className="absolute bottom-3 right-4 z-10 rounded-md bg-black/30 px-2 py-1 text-right text-xs font-medium text-white/90 backdrop-blur-sm sm:bottom-4 sm:right-5">
            Architecture inspiration · not a property listing
          </figcaption>
        </figure>
        <div className="relative z-10 flex min-h-[44rem] flex-col justify-center p-5 sm:min-h-[40rem] sm:p-8 lg:min-h-[36rem] lg:max-w-[54rem] lg:p-12 xl:p-14">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
            Property discovery · Pakistan
          </p>
          <h1
            className="display-heading mt-4 max-w-[12ch] text-4xl leading-[1.06] text-white sm:text-5xl lg:text-[3.6rem]"
            id="home-title"
          >
            Find a place that feels like yours.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/85 sm:text-lg">
            Search available homes, land, and spaces with the details that matter to you.
          </p>
          <HomeSearch />
        </div>
      </section>

      <section
        aria-labelledby="home-categories-title"
        className="home-categories mt-6 sm:mt-8"
        data-home-section="property-categories"
      >
        <h2 className="sr-only" id="home-categories-title">
          Property categories
        </h2>
        <ul className="grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
          {PROPERTY_CATEGORIES.map((category, index) => (
            <li className="min-w-0" key={category.kind}>
              <Link
                className={`group flex min-h-24 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-4 text-left no-underline transition-colors hover:border-accent/50 sm:min-h-28 sm:gap-4 sm:px-5 ${
                  index === PROPERTY_CATEGORIES.length - 1 ? "col-span-2 sm:col-span-1" : ""
                }`}
                href={category.href}
              >
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-subtle text-accent transition-colors group-hover:bg-accent group-hover:text-accent-contrast"
                >
                  <CategoryIcon kind={category.kind} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground sm:text-base">{category.title}</span>
                  <span className="mt-0.5 block text-xs text-secondary">{category.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="featured-properties-title"
        className="home-section scroll-mt-24"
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
        className="home-section scroll-mt-24"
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
        className="home-section scroll-mt-24"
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
        className="home-section scroll-mt-24"
        data-home-section="featured-agents-agencies"
      >
        <SectionHeading
          description="Fictional profiles only. No identity, agency, or verification claims are represented."
          id="featured-professionals-title"
          title="Featured agents & agencies"
        />
        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 border-b border-border pb-3 font-serif text-2xl font-medium text-foreground">Agents</h3>
            <LocalContentCards
              error={contentResult.status === "rejected"}
              familyLabel="Agent"
              items={content?.agents.items ?? null}
              routePrefix="/agents"
            />
          </div>
          <div>
            <h3 className="mb-4 border-b border-border pb-3 font-serif text-2xl font-medium text-foreground">Agencies</h3>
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
        className="home-section scroll-mt-24"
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
        className="home-cta home-section scroll-mt-24 rounded-2xl bg-surface-subtle px-5 py-8 sm:px-9 sm:py-10"
        data-home-section="cta"
      >
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow">Start exploring</p>
            <h2
              className="display-heading mt-2 text-3xl leading-tight text-foreground sm:text-4xl"
              id="home-cta-title"
            >
              Your next search starts here.
            </h2>
            <p className="mt-2 max-w-2xl text-secondary">
              Begin with the locations and property types that suit your search.
            </p>
          </div>
          <div className="flex w-full flex-col sm:w-auto">
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-5 font-semibold text-accent-contrast no-underline transition-opacity hover:text-accent-contrast hover:opacity-90"
              href="/properties"
            >
              Explore properties
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
