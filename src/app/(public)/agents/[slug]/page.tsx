import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalContentNotice } from "@/components/local-content-page";
import { PropertyCard } from "@/components/public-property-card";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { getAgentBySlug } from "@/lib/db/marketplace-directory-repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const data = await getAgentBySlug(await getApplicationDatabase(), slug);
  if (!data) return { title: "Agent not found", robots: { index: false, follow: false } };
  return {
    title: `${data.agent.title} — Demonstration agent profile`,
    robots: { index: false, follow: false },
  };
}

export default async function AgentDetailPage({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const data = await getAgentBySlug(await getApplicationDatabase(), slug);
  if (!data) notFound();

  const { agent, agency, properties } = data;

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
          <li><Link className="font-medium text-accent hover:underline" href="/agents">Agents</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{agent.title}</li>
        </ol>
      </nav>

      <div className="mt-5">
        <LocalContentNotice />
      </div>

      <section className="mt-6 grid gap-6 rounded-2xl border border-border bg-surface p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
        <div className="relative size-28 overflow-hidden rounded-full border border-border bg-surface-subtle sm:size-36">
          {agent.portraitImage ? (
            <Image
              alt={`Portrait of ${agent.title}`}
              className="object-cover"
              fill
              priority
              sizes="144px"
              src={agent.portraitImage}
            />
          ) : null}
        </div>
        <div>
          <p className="eyebrow">Fictional demonstration profile</p>
          <h1 className="display-heading mt-1 text-3xl text-foreground sm:text-5xl">
            {agent.title}
          </h1>
          <p className="mt-1.5 text-base font-medium text-secondary">
            {agent.designation} · {agent.city}
          </p>
          <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-6 text-secondary">
            {agent.body}
          </p>

          <dl className="mt-5 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-muted">Demo Phone</dt>
              <dd className="mt-0.5 font-semibold text-foreground">{agent.demoPhone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Demo Email</dt>
              <dd className="mt-0.5 truncate font-semibold text-foreground">{agent.demoEmail}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Areas of Operation</dt>
              <dd className="mt-0.5 font-semibold text-foreground">
                {agent.areasOfOperation.join(", ") || agent.city}
              </dd>
            </div>
          </dl>

          {agency ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-muted">Associated Agency:</span>
              <Link
                className="inline-flex min-h-10 items-center rounded-lg border border-border bg-surface-subtle px-3.5 text-sm font-semibold text-accent no-underline hover:border-accent"
                href={`/agencies/${encodeURIComponent(agency.slug)}`}
              >
                {agency.title} →
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="agent-properties-heading" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="display-heading text-3xl text-foreground" id="agent-properties-heading">
              Managed properties ({properties.length})
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Demonstration listings associated with {agent.title}.
            </p>
          </div>
          <Link
            className="text-sm font-semibold text-accent hover:underline"
            href={`/properties?city=${encodeURIComponent(agent.city)}`}
          >
            Browse all {agent.city} properties →
          </Link>
        </div>

        {properties.length === 0 ? (
          <div className="mt-5">
            <StatePanel title="No managed properties">
              No published demonstration listings are currently linked to this agent.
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
