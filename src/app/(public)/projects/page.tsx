import Image from "next/image";
import Link from "next/link";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { listProjects } from "@/lib/db/marketplace-directory-repository";

export const metadata = {
  title: "New Projects — Demonstration directory",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const projects = await listProjects(await getApplicationDatabase(), 50);

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Developments · Demonstration showcase</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
          New Projects
        </h1>
        <p className="mt-3 text-base leading-7 text-secondary">
          Explore fictional residential, apartment, commercial, and mixed-use project showcases across Pakistan. No real NOC approvals or developer claims are represented.
        </p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      <ul className="mt-8 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <li key={project.publicId}>
            <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50">
              <Link
                className="flex flex-1 flex-col text-foreground no-underline"
                href={`/projects/${encodeURIComponent(project.slug)}`}
              >
                <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                  {project.coverImage ? (
                    <Image
                      alt={`Cover photograph for ${project.title}`}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      src={project.coverImage}
                    />
                  ) : null}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-accent-contrast">
                      {project.projectCategory}
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-semibold text-secondary">
                    {project.area ? `${project.area}, ${project.city}` : project.city}
                  </p>
                  <h2 className="display-heading mt-1.5 text-2xl text-foreground group-hover:text-accent">
                    {project.title}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-secondary">
                    {project.summary}
                  </p>
                  <p className="mt-3 text-sm font-bold text-accent">
                    {project.demoPriceRange}
                  </p>
                </div>
              </Link>
              <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3.5 text-xs">
                <span className="truncate text-muted">{project.sampleStatus}</span>
                <span className="shrink-0 font-semibold text-accent">
                  {project.propertyCount} {project.propertyCount === 1 ? "unit" : "units"} →
                </span>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
