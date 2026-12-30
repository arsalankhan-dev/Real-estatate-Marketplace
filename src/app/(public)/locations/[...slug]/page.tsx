import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalContentNotice } from "@/components/local-content-page";
import { PropertyCard } from "@/components/public-property-card";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { getLocationBySlug } from "@/lib/db/marketplace-directory-repository";

type Props = Readonly<{ params: Promise<{ slug: string[] }> }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const locSlug = slug[0];
  if (!locSlug) return { title: "Location not found", robots: { index: false, follow: false } };
  const data = await getLocationBySlug(await getApplicationDatabase(), locSlug);
  if (!data) return { title: "Location not found", robots: { index: false, follow: false } };
  return {
    title: `${data.location.title} Properties — Demonstration location guide`,
    robots: { index: false, follow: false },
  };
}

export default async function LocationCatchAllPage({ params }: Props) {
  const { slug } = await params;
  if (slug.length !== 1) notFound();
  const locSlug = slug[0];
  if (!locSlug) notFound();

  const data = await getLocationBySlug(await getApplicationDatabase(), locSlug);
  if (!data) notFound();

  const { location, properties, projects, categoryBreakdown, otherLocations } = data;

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <nav aria-label="Breadcrumb">
        <ol className="flex list-none flex-wrap items-center gap-2 p-0 text-sm text-secondary">
          <li><Link className="font-medium text-accent hover:underline" href="/">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link className="font-medium text-accent hover:underline" href="/cities">Locations</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{location.title}</li>
        </ol>
      </nav>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface">
        {location.coverImage ? (
          <div className="relative aspect-[21/7] w-full bg-surface-subtle">
            <Image
              alt={`Location view for ${location.title}`}
              className="object-cover"
              fill
              priority
              sizes="100vw"
              src={location.coverImage}
            />
          </div>
        ) : null}
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">
                {location.locationType === "city" ? "City guide" : `Area · ${location.city}`} · Demonstration
              </p>
              <h1 className="display-heading mt-2 text-4xl text-foreground sm:text-5xl">
                Properties in {location.title}
              </h1>
            </div>
            <Link
              className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-accent-contrast no-underline hover:opacity-90"
              href={`/properties?city=${encodeURIComponent(location.title)}`}
            >
              Filter in search ({location.propertyCount})
            </Link>
          </div>
          <p className="mt-3 max-w-3xl text-base leading-7 text-secondary">
            {location.summary}
          </p>

          {categoryBreakdown.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {categoryBreakdown.map((cat) => (
                <Link
                  className="rounded-lg border border-border bg-surface-subtle px-3.5 py-2 text-xs font-semibold text-foreground no-underline hover:border-accent hover:text-accent"
                  href={`/properties?city=${encodeURIComponent(location.title)}&propertyType=${encodeURIComponent(cat.propertyType)}`}
                  key={cat.propertyType}
                >
                  {cat.propertyType}: {cat.count}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className="mt-5">
        <LocalContentNotice />
      </div>

      <section aria-labelledby="location-properties-heading" className="mt-10">
        <h2 className="display-heading text-3xl text-foreground" id="location-properties-heading">
          Available demonstration listings ({location.propertyCount})
        </h2>
        {properties.length === 0 ? (
          <div className="mt-5">
            <StatePanel title="No listings in this location yet">
              Explore other popular locations below or browse all properties.
            </StatePanel>
          </div>
        ) : (
          <ul className="mt-6 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <li key={property.publicId}>
                <PropertyCard property={property} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {projects.length > 0 ? (
        <section aria-labelledby="location-projects-heading" className="mt-12">
          <h2 className="display-heading text-3xl text-foreground" id="location-projects-heading">
            Related projects in {location.title}
          </h2>
          <ul className="mt-5 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((proj) => (
              <li key={proj.publicId}>
                <Link
                  className="block h-full overflow-hidden rounded-2xl border border-border bg-surface text-foreground no-underline transition-colors hover:border-accent/50"
                  href={`/projects/${encodeURIComponent(proj.slug)}`}
                >
                  {proj.coverImage ? (
                    <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                      <Image
                        alt={proj.title}
                        className="object-cover"
                        fill
                        sizes="(min-width: 1024px) 33vw, 100vw"
                        src={proj.coverImage}
                      />
                    </div>
                  ) : null}
                  <div className="p-5">
                    <p className="eyebrow">{proj.projectCategory}</p>
                    <h3 className="mt-1.5 font-serif text-xl font-medium text-foreground">
                      {proj.title}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-accent">
                      {proj.demoPriceRange}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {otherLocations.length > 0 ? (
        <section aria-labelledby="other-locations-heading" className="mt-12">
          <h2 className="display-heading text-2xl text-foreground sm:text-3xl" id="other-locations-heading">
            Explore other locations
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {otherLocations.map((loc) => (
              <Link
                className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
                href={`/locations/${encodeURIComponent(loc.slug)}`}
                key={loc.publicId}
              >
                {loc.title} ({loc.propertyCount})
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
