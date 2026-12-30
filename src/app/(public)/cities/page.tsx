import Image from "next/image";
import Link from "next/link";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { listLocationsWithCounts } from "@/lib/db/marketplace-directory-repository";

export const metadata = {
  title: "Cities & Popular Locations — Demonstration directory",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CitiesPage() {
  const locations = await listLocationsWithCounts(await getApplicationDatabase(), 50);

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Location discovery · Pakistan</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
          Cities & Popular Areas
        </h1>
        <p className="mt-3 text-base leading-7 text-secondary">
          Explore Pakistani cities, sectors, and housing communities with live demonstration listing counts from the database.
        </p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      <ul className="mt-8 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {locations.map((loc) => (
          <li key={loc.publicId}>
            <Link
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground no-underline transition-colors hover:border-accent/50"
              href={`/locations/${encodeURIComponent(loc.slug)}`}
            >
              <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                {loc.coverImage ? (
                  <Image
                    alt={loc.title}
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    src={loc.coverImage}
                  />
                ) : null}
                <span className="absolute left-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
                  {loc.locationType === "city" ? "City" : loc.city}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="font-serif text-xl font-semibold text-foreground group-hover:text-accent">
                  {loc.title}
                </h2>
                <p className="mt-1.5 flex-1 text-xs leading-5 text-secondary line-clamp-2">
                  {loc.summary}
                </p>
                <p className="mt-3 text-xs font-bold text-accent">
                  {loc.propertyCount} {loc.propertyCount === 1 ? "listing" : "listings"} →
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
