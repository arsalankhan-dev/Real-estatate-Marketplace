import Image from "next/image";
import Link from "next/link";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { listAgencies } from "@/lib/db/marketplace-directory-repository";

export const metadata = {
  title: "Agencies — Demonstration directory",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AgenciesPage() {
  const agencies = await listAgencies(await getApplicationDatabase(), 50);

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Brokerages & advisories · Demonstration</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
          Real Estate Agencies
        </h1>
        <p className="mt-3 text-base leading-7 text-secondary">
          Fictional demonstration agencies across Islamabad, Rawalpindi, Lahore, and Karachi, each connected to their agents and property listings.
        </p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      <ul className="mt-8 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
        {agencies.map((agency) => (
          <li key={agency.publicId}>
            <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50">
              <Link
                className="flex flex-1 flex-col text-foreground no-underline"
                href={`/agencies/${encodeURIComponent(agency.slug)}`}
              >
                <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                  {agency.coverImage ? (
                    <Image
                      alt={`Cover image for ${agency.title}`}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      src={agency.coverImage}
                    />
                  ) : null}
                  <span className="absolute left-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                    {agency.city}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="eyebrow">Demo agency</p>
                  <h2 className="display-heading mt-1.5 text-2xl text-foreground group-hover:text-accent">
                    {agency.title}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-secondary">
                    {agency.summary}
                  </p>
                  <p className="mt-3 text-xs text-muted">{agency.demoAddress}</p>
                </div>
              </Link>
              <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3.5 text-xs font-semibold">
                <span className="text-secondary">
                  {agency.agentCount} {agency.agentCount === 1 ? "agent" : "agents"}
                </span>
                <span className="text-accent">
                  {agency.propertyCount} {agency.propertyCount === 1 ? "property" : "properties"} →
                </span>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
