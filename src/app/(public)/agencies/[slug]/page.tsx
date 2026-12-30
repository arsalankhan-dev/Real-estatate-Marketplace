import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalContentNotice } from "@/components/local-content-page";
import { PropertyCard } from "@/components/public-property-card";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { getAgencyBySlug } from "@/lib/db/marketplace-directory-repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const data = await getAgencyBySlug(await getApplicationDatabase(), slug);
  if (!data) return { title: "Agency not found", robots: { index: false, follow: false } };
  return {
    title: `${data.agency.title} — Demonstration agency`,
    robots: { index: false, follow: false },
  };
}

export default async function AgencyDetailPage({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const data = await getAgencyBySlug(await getApplicationDatabase(), slug);
  if (!data) notFound();

  const { agency, agents, properties } = data;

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
          <li><Link className="font-medium text-accent hover:underline" href="/agencies">Agencies</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{agency.title}</li>
        </ol>
      </nav>

      <div className="mt-5">
        <LocalContentNotice />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface">
        {agency.coverImage ? (
          <div className="relative aspect-[21/8] w-full bg-surface-subtle">
            <Image
              alt={`Cover image for ${agency.title}`}
              className="object-cover"
              fill
              priority
              sizes="100vw"
              src={agency.coverImage}
            />
          </div>
        ) : null}
        <div className="p-6 sm:p-8">
          <p className="eyebrow">Fictional demonstration agency · {agency.city}</p>
          <h1 className="display-heading mt-2 text-3xl text-foreground sm:text-5xl">
            {agency.title}
          </h1>
          <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-6 text-secondary sm:text-base">
            {agency.body}
          </p>
          <dl className="mt-6 grid gap-4 border-t border-border pt-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-muted">Demo Office Address</dt>
              <dd className="mt-0.5 font-medium text-foreground">{agency.demoAddress}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Demo Phone</dt>
              <dd className="mt-0.5 font-medium text-foreground">{agency.demoPhone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Demo Email</dt>
              <dd className="mt-0.5 truncate font-medium text-foreground">{agency.demoEmail}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section aria-labelledby="agency-agents-heading" className="mt-12">
        <h2 className="display-heading text-3xl text-foreground" id="agency-agents-heading">
          Team agents ({agents.length})
        </h2>
        <ul className="mt-5 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((agent) => (
            <li key={agent.publicId}>
              <Link
                className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 text-foreground no-underline transition-colors hover:border-accent/50"
                href={`/agents/${encodeURIComponent(agent.slug)}`}
              >
                <div className="relative size-16 shrink-0 overflow-hidden rounded-full border border-border bg-surface-subtle">
                  {agent.portraitImage ? (
                    <Image
                      alt={agent.title}
                      className="object-cover"
                      fill
                      sizes="64px"
                      src={agent.portraitImage}
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-serif text-lg font-semibold text-foreground">
                    {agent.title}
                  </h3>
                  <p className="truncate text-xs text-secondary">{agent.designation}</p>
                  <p className="mt-1 text-xs font-semibold text-accent">
                    {agent.propertyCount} {agent.propertyCount === 1 ? "listing" : "listings"} →
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="agency-properties-heading" className="mt-12">
        <h2 className="display-heading text-3xl text-foreground" id="agency-properties-heading">
          Agency properties ({properties.length})
        </h2>
        {properties.length === 0 ? (
          <div className="mt-5">
            <StatePanel title="No listings yet">
              No published demonstration properties are currently linked to this agency.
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
    </main>
  );
}
