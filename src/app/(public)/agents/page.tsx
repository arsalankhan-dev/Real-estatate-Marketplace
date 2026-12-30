import Image from "next/image";
import Link from "next/link";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { listAgents } from "@/lib/db/marketplace-directory-repository";

export const metadata = {
  title: "Agents — Demonstration directory",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  const agents = await listAgents(await getApplicationDatabase(), 50);

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Property professionals · Demonstration</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
          Real Estate Agents
        </h1>
        <p className="mt-3 text-base leading-7 text-secondary">
          Explore fictional demonstration agent profiles connected to sample agencies and properties across Pakistan.
        </p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      <ul className="mt-8 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => (
          <li key={agent.publicId}>
            <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50">
              <Link
                className="flex flex-1 flex-col p-5 text-foreground no-underline"
                href={`/agents/${encodeURIComponent(agent.slug)}`}
              >
                <div className="flex items-center gap-4">
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-full border border-border bg-surface-subtle">
                    {agent.portraitImage ? (
                      <Image
                        alt={`Portrait of ${agent.title}`}
                        className="object-cover"
                        fill
                        sizes="80px"
                        src={agent.portraitImage}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                      {agent.city}
                    </p>
                    <h2 className="mt-0.5 truncate font-serif text-xl font-semibold text-foreground group-hover:text-accent">
                      {agent.title}
                    </h2>
                    <p className="mt-0.5 line-clamp-2 text-xs text-secondary">
                      {agent.designation}
                    </p>
                  </div>
                </div>

                <p className="mt-4 flex-1 text-sm leading-6 text-secondary">
                  {agent.specialization}
                </p>

                {agent.areasOfOperation.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {agent.areasOfOperation.map((area) => (
                      <span
                        className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-secondary"
                        key={area}
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                ) : null}
              </Link>

              <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3.5 text-xs">
                <span className="truncate font-medium text-secondary">
                  {agent.agencyTitle ?? "Independent Demo"}
                </span>
                <span className="shrink-0 font-semibold text-accent">
                  {agent.propertyCount} {agent.propertyCount === 1 ? "listing" : "listings"} →
                </span>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
