import Image from "next/image";
import Link from "next/link";
import { CatalogueNotice } from "@/components/catalogue-notice";
import { PropertyCard } from "@/components/public-property-card";
import { getApplicationDatabase } from "@/lib/db/application-database";
import {
  listAgencies,
  listAgents,
  listArticles,
  listLocationsWithCounts,
  listProjects,
} from "@/lib/db/marketplace-directory-repository";
import { getPublicHomepageShowcase } from "@/lib/db/public-property-repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Property marketplace | Pakistani Real Estate Portal (Demo)",
  description:
    "Explore residential, commercial, plot, and rental properties across Islamabad, Rawalpindi, Lahore, and Karachi.",
  robots: {
    index: false,
    follow: false,
  },
};

const CATEGORY_CARDS = [
  {
    title: "Houses",
    propertyType: "House",
    description: "Family homes, villas & farmhouses",
    href: "/properties?propertyType=House",
    image: "/demo/property-pool/house-exterior/house-exterior-002.jpg",
  },
  {
    title: "Apartments",
    propertyType: "Apartment",
    description: "Flats, suites & sky penthouses",
    href: "/properties?propertyType=Apartment",
    image: "/demo/property-pool/apartment-exterior/apartment-exterior-001.jpg",
  },
  {
    title: "Plots",
    propertyType: "Plot",
    description: "Residential & commercial parcels",
    href: "/properties?propertyType=Plot",
    image: "/demo/property-pool/plot-land/plot-land-001.jpg",
  },
  {
    title: "Commercial",
    propertyType: "Commercial",
    description: "Offices, shops & plazas",
    href: "/properties?propertyType=Commercial",
    image: "/demo/property-pool/commercial-office/commercial-office-001.jpg",
  },
] as const;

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
          <p className="mt-1.5 max-w-2xl text-sm text-secondary sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {href && linkLabel ? (
        <Link
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          href={href}
        >
          {linkLabel} →
        </Link>
      ) : null}
    </div>
  );
}

function HomeSearch() {
  return (
    <form
      action="/properties"
      className="mt-7 grid gap-3 rounded-2xl border border-border bg-surface p-4 text-foreground shadow-lg sm:mt-8 sm:p-5"
      method="get"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_auto] lg:items-end">
        <div className="grid min-w-0 gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-city">
            City or area
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            defaultValue=""
            id="home-city"
            name="city"
          >
            <option value="">All Pakistani cities</option>
            <option value="Islamabad">Islamabad</option>
            <option value="Rawalpindi">Rawalpindi</option>
            <option value="Lahore">Lahore</option>
            <option value="Karachi">Karachi</option>
            <option value="Faisalabad">Faisalabad</option>
            <option value="Multan">Multan</option>
            <option value="Peshawar">Peshawar</option>
            <option value="DHA">DHA</option>
            <option value="Bahria Town">Bahria Town</option>
            <option value="Blue Area">Blue Area</option>
            <option value="Gulberg">Gulberg</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-purpose">
            Purpose
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            defaultValue=""
            id="home-purpose"
            name="purpose"
          >
            <option value="">Buy or rent</option>
            <option value="For Sale">For Sale</option>
            <option value="For Rent">For Rent</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-semibold text-secondary" htmlFor="home-property-type">
            Property type
          </label>
          <select
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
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
        <button
          className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-6 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90"
          type="submit"
        >
          Search properties
        </button>
      </div>
    </form>
  );
}

export default async function HomePage() {
  let dbError = false;
  let showcase: Awaited<ReturnType<typeof getPublicHomepageShowcase>> = {
    featuredSale: [],
    rentals: [],
    categoryCounts: {},
  };
  let locations: Awaited<ReturnType<typeof listLocationsWithCounts>> = [];
  let projects: Awaited<ReturnType<typeof listProjects>> = [];
  let agents: Awaited<ReturnType<typeof listAgents>> = [];
  let agencies: Awaited<ReturnType<typeof listAgencies>> = [];
  let articles: Awaited<ReturnType<typeof listArticles>> = [];

  try {
    const db = await getApplicationDatabase();
    [showcase, locations, projects, agents, agencies, articles] =
      await Promise.all([
        getPublicHomepageShowcase(db),
        listLocationsWithCounts(db, 6),
        listProjects(db, 3),
        listAgents(db, 4),
        listAgencies(db, 3),
        listArticles(db, 3),
      ]);
  } catch (error) {
    dbError = true;
    console.error("HomePage database error:", error);
  }

  return (
    <main
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-0 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      {/* 2. HERO + SEARCH */}
      <section
        aria-labelledby="home-title"
        className="home-hero relative isolate min-h-[38rem] overflow-hidden rounded-2xl bg-[#111c17] sm:min-h-[36rem]"
        data-home-section="hero-search"
      >
        <figure className="absolute inset-0 z-0 m-0">
          <Image
            alt="Contemporary residential architecture at dusk"
            className="object-cover object-center"
            fill
            priority
            sizes="(min-width: 1280px) 1280px, 100vw"
            src="/demo/property-pool/house-exterior/house-exterior-001.jpg"
          />
          <div aria-hidden="true" className="home-hero-overlay absolute inset-0" />
          <figcaption className="absolute bottom-3 right-4 z-10 rounded-md bg-black/40 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
            Demonstration showcase · Pakistan
          </figcaption>
        </figure>
        <div className="relative z-10 flex min-h-[38rem] flex-col justify-center p-5 sm:min-h-[36rem] sm:p-8 lg:max-w-[58rem] lg:p-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/85">
            Pakistani Real Estate Marketplace · Demonstration
          </p>
          <h1
            className="display-heading mt-3 max-w-[14ch] text-4xl leading-[1.06] text-white sm:text-5xl lg:text-[3.5rem]"
            id="home-title"
          >
            Find a place that feels like yours.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/85 sm:text-lg">
            Explore residential homes, apartments, commercial spaces, plots, new projects, and trusted demonstration advisors across Pakistan.
          </p>
          <HomeSearch />
        </div>
      </section>

      {/* 3. PROPERTY CATEGORIES */}
      <section
        aria-labelledby="home-categories-title"
        className="home-categories mt-10"
        data-home-section="property-categories"
      >
        <SectionHeading
          description="Browse by property type with live counts from the demonstration catalogue."
          id="home-categories-title"
          title="Explore by category"
        />
        <ul className="mt-5 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_CARDS.map((category) => {
            const countVal = showcase.categoryCounts[category.propertyType] ?? 0;
            return (
              <li key={category.propertyType}>
                <Link
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground no-underline transition-colors hover:border-accent/50"
                  href={category.href}
                >
                  <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                    <Image
                      alt={category.title}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      src={category.image}
                    />
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-3 p-4">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-foreground group-hover:text-accent">
                        {category.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-secondary">{category.description}</p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-bold text-accent">
                      {countVal}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 4. FEATURED PROPERTIES */}
      <section
        aria-labelledby="featured-properties-title"
        className="home-section scroll-mt-24"
        data-home-section="featured-properties"
      >
        <SectionHeading
          description="Published demonstration listings across Islamabad, Rawalpindi, Lahore, and Karachi."
          href="/properties?purpose=For%20Sale"
          id="featured-properties-title"
          linkLabel="View all properties"
          title="Featured properties for sale"
        />
        <div className="mt-4">
          <CatalogueNotice />
        </div>
        {dbError ? (
          <div className="mt-5 rounded-2xl border border-danger bg-surface p-6" role="alert">
            <h3 className="font-serif text-xl font-medium text-danger">
              Database connection or migration required
            </h3>
            <p className="mt-2 text-sm text-secondary">
              Ensure <code>TURSO_DATABASE_URL</code> and <code>TURSO_AUTH_TOKEN</code> are configured and run <code>npm run db:migrate:turso</code> against your remote database.
            </p>
          </div>
        ) : null}
        <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {showcase.featuredSale.map((property) => (
            <li key={property.publicId}>
              <PropertyCard property={property} />
            </li>
          ))}
        </ul>
      </section>

      {/* RENTAL SHOWCASE */}
      <section
        aria-labelledby="rental-properties-title"
        className="home-section scroll-mt-24"
        data-home-section="rental-properties"
      >
        <SectionHeading
          description="Residential and commercial rental demonstration listings with monthly PKR rates."
          href="/properties?purpose=For%20Rent"
          id="rental-properties-title"
          linkLabel="View all rentals"
          title="Properties for rent"
        />
        <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {showcase.rentals.slice(0, 3).map((property) => (
            <li key={property.publicId}>
              <PropertyCard property={property} />
            </li>
          ))}
        </ul>
      </section>

      {/* 5. POPULAR LOCATIONS */}
      <section
        aria-labelledby="popular-locations-title"
        className="home-section scroll-mt-24"
        data-home-section="popular-locations"
      >
        <SectionHeading
          description="Major Pakistani cities and sought-after sectors with live listing counts."
          href="/cities"
          id="popular-locations-title"
          linkLabel="View all locations"
          title="Popular locations"
        />
        <ul className="mt-5 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((loc) => (
            <li key={loc.publicId}>
              <Link
                className="group flex h-full items-center gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-3.5 text-foreground no-underline transition-colors hover:border-accent/50"
                href={`/locations/${encodeURIComponent(loc.slug)}`}
              >
                <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-surface-subtle">
                  {loc.coverImage ? (
                    <Image
                      alt={loc.title}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      fill
                      sizes="96px"
                      src={loc.coverImage}
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="eyebrow">
                    {loc.locationType === "city" ? "City" : loc.city}
                  </p>
                  <h3 className="mt-1 truncate font-serif text-xl font-semibold text-foreground group-hover:text-accent">
                    {loc.title}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-accent">
                    {loc.propertyCount} {loc.propertyCount === 1 ? "property" : "properties"} →
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. NEW PROJECTS */}
      <section
        aria-labelledby="new-projects-title"
        className="home-section scroll-mt-24"
        data-home-section="new-projects"
      >
        <SectionHeading
          description="Fictional residential, apartment, and commercial project showcases."
          href="/projects"
          id="new-projects-title"
          linkLabel="View all projects"
          title="New projects"
        />
        <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-3">
          {projects.map((project) => (
            <li key={project.publicId}>
              <Link
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground no-underline transition-colors hover:border-accent/50"
                href={`/projects/${encodeURIComponent(project.slug)}`}
              >
                <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                  {project.coverImage ? (
                    <Image
                      alt={project.title}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      src={project.coverImage}
                    />
                  ) : null}
                  <span className="absolute left-3 top-3 rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-accent-contrast">
                    {project.projectCategory}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-semibold text-secondary">
                    {project.area ? `${project.area}, ${project.city}` : project.city}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-foreground group-hover:text-accent">
                    {project.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm text-secondary line-clamp-2">
                    {project.summary}
                  </p>
                  <p className="mt-3 text-sm font-bold text-accent">
                    {project.demoPriceRange}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 7. FEATURED AGENTS & AGENCIES */}
      <section
        aria-labelledby="featured-professionals-title"
        className="home-section scroll-mt-24"
        data-home-section="featured-agents-agencies"
      >
        <SectionHeading
          description="Fictional demonstration advisors and partner brokerages connected to catalogue listings."
          id="featured-professionals-title"
          title="Featured agents & agencies"
        />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-serif text-2xl font-medium text-foreground">Agents</h3>
              <Link className="text-xs font-semibold text-accent hover:underline" href="/agents">
                All agents →
              </Link>
            </div>
            <ul className="grid list-none grid-cols-1 gap-3.5 p-0 sm:grid-cols-2">
              {agents.map((agent) => (
                <li key={agent.publicId}>
                  <Link
                    className="group flex h-full items-center gap-3.5 rounded-2xl border border-border bg-surface p-4 text-foreground no-underline transition-colors hover:border-accent/50"
                    href={`/agents/${encodeURIComponent(agent.slug)}`}
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-border bg-surface-subtle">
                      {agent.portraitImage ? (
                        <Image
                          alt={agent.title}
                          className="object-cover"
                          fill
                          sizes="56px"
                          src={agent.portraitImage}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate font-serif text-base font-semibold text-foreground group-hover:text-accent">
                        {agent.title}
                      </h4>
                      <p className="truncate text-xs text-secondary">{agent.city}</p>
                      <p className="mt-1 text-xs font-semibold text-accent">
                        {agent.propertyCount} listings →
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-serif text-2xl font-medium text-foreground">Agencies</h3>
              <Link className="text-xs font-semibold text-accent hover:underline" href="/agencies">
                All agencies →
              </Link>
            </div>
            <ul className="grid list-none gap-3.5 p-0">
              {agencies.map((agency) => (
                <li key={agency.publicId}>
                  <Link
                    className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-3.5 text-foreground no-underline transition-colors hover:border-accent/50"
                    href={`/agencies/${encodeURIComponent(agency.slug)}`}
                  >
                    <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-surface-subtle">
                      {agency.coverImage ? (
                        <Image
                          alt={agency.title}
                          className="object-cover"
                          fill
                          sizes="96px"
                          src={agency.coverImage}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="eyebrow">{agency.city}</p>
                      <h4 className="mt-0.5 truncate font-serif text-lg font-semibold text-foreground group-hover:text-accent">
                        {agency.title}
                      </h4>
                      <p className="mt-1 text-xs text-secondary">
                        {agency.agentCount} agents · {agency.propertyCount} properties
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 8. LATEST ARTICLES */}
      <section
        aria-labelledby="latest-articles-title"
        className="home-section scroll-mt-24"
        data-home-section="latest-articles"
      >
        <SectionHeading
          description="Practical guides for buyers, investors, and tenants across Pakistan (demonstration content)."
          href="/articles"
          id="latest-articles-title"
          linkLabel="View all articles"
          title="Latest articles & guides"
        />
        <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-3">
          {articles.map((article) => (
            <li key={article.publicId}>
              <Link
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground no-underline transition-colors hover:border-accent/50"
                href={`/articles/${encodeURIComponent(article.slug)}`}
              >
                <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                  {article.coverImage ? (
                    <Image
                      alt={article.title}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      src={article.coverImage}
                    />
                  ) : null}
                  <span className="absolute left-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
                    {article.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-muted">
                    {article.publishedDateLabel} · {article.readingTime}
                  </p>
                  <h3 className="mt-1.5 font-serif text-xl font-semibold leading-snug text-foreground group-hover:text-accent">
                    {article.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm text-secondary line-clamp-2">
                    {article.summary}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 9. CTA */}
      <section
        aria-labelledby="home-cta-title"
        className="home-cta home-section scroll-mt-24 rounded-2xl border border-border bg-surface-subtle px-5 py-8 sm:px-9 sm:py-10"
        data-home-section="cta"
      >
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="eyebrow">Start exploring</p>
            <h2
              className="display-heading mt-2 text-3xl leading-tight text-foreground sm:text-4xl"
              id="home-cta-title"
            >
              Ready to explore properties or connect with an advisor?
            </h2>
            <p className="mt-2 max-w-2xl text-secondary">
              Filter by city, budget in PKR, bedrooms, and property type, or browse our demonstration directory of agents and agencies.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-5 text-sm font-semibold text-accent-contrast no-underline transition-opacity hover:opacity-90"
              href="/properties"
            >
              Browse all properties
            </Link>
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border bg-surface px-5 text-sm font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
              href="/agents"
            >
              Contact a demo agent
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
