import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalContentNotice } from "@/components/local-content-page";
import { PropertyGallery } from "@/components/property-gallery";
import { PropertyCard } from "@/components/public-property-card";
import { StatePanel } from "@/components/state-panel";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { getProjectBySlug } from "@/lib/db/marketplace-directory-repository";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProjectBySlug(await getApplicationDatabase(), slug);
  return data
    ? {
        title: `${data.project.title} — Demonstration project`,
        robots: { index: false, follow: false },
      }
    : { title: "Project not found", robots: { index: false, follow: false } };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const data = await getProjectBySlug(await getApplicationDatabase(), slug);
  if (!data) notFound();

  const { project, agency, properties } = data;
  const galleryItems = project.galleryImages.map((url, idx) => ({
    publicId: `${project.publicId}-img-${idx + 1}`,
    altText: `${project.title} — showcase view ${idx + 1} (demonstration)`,
    url,
    isSynthetic: true,
  }));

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
          <li><Link className="font-medium text-accent hover:underline" href="/projects">Projects</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{project.title}</li>
        </ol>
      </nav>

      <header className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-accent-contrast">
            {project.projectCategory}
          </span>
          <h1 className="display-heading mt-3 text-4xl text-foreground sm:text-5xl">
            {project.title}
          </h1>
          <p className="mt-2 text-lg text-secondary">
            {project.area ? `${project.area}, ${project.city}` : project.city}
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-foreground no-underline hover:border-accent hover:text-accent"
          href="/projects"
        >
          Back to projects
        </Link>
      </header>

      <div className="mt-5">
        <LocalContentNotice />
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,0.75fr)]">
        <section
          aria-label="Project gallery"
          className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface"
        >
          <PropertyGallery
            altFallback={`Gallery for ${project.title}`}
            images={galleryItems}
          />
        </section>

        <aside className="grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div>
            <p className="eyebrow">Project overview</p>
            <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">
              Key facts (Demo)
            </h2>
          </div>
          <dl className="divide-y divide-border border-t border-border text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Demo Price Range</dt>
              <dd className="font-bold text-accent">{project.demoPriceRange}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Category</dt>
              <dd className="font-semibold text-foreground">{project.projectCategory}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Location</dt>
              <dd className="font-semibold text-foreground">
                {project.area ? `${project.area}, ${project.city}` : project.city}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Status</dt>
              <dd className="font-semibold text-foreground">{project.sampleStatus}</dd>
            </div>
            {project.propertyTypes.length > 0 ? (
              <div className="grid gap-1 py-3">
                <dt className="text-muted">Property Types</dt>
                <dd className="font-semibold text-foreground">
                  {project.propertyTypes.join(", ")}
                </dd>
              </div>
            ) : null}
          </dl>

          {agency ? (
            <div className="border-t border-border pt-4">
              <p className="text-xs font-medium text-muted">Associated Agency (Demo)</p>
              <Link
                className="mt-1 block font-serif text-lg font-semibold text-accent no-underline hover:underline"
                href={`/agencies/${encodeURIComponent(agency.slug)}`}
              >
                {agency.title} →
              </Link>
            </div>
          ) : null}
        </aside>
      </div>

      <section className="mt-8 max-w-4xl rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-serif text-2xl font-medium text-foreground">
          About this demonstration project
        </h2>
        <p className="mt-3 whitespace-pre-line text-sm leading-7 text-secondary sm:text-base">
          {project.body}
        </p>
      </section>

      <section aria-labelledby="project-properties-heading" className="mt-12">
        <h2 className="display-heading text-3xl text-foreground" id="project-properties-heading">
          Related properties ({properties.length})
        </h2>
        {properties.length === 0 ? (
          <div className="mt-5">
            <StatePanel title="No individual units linked yet">
              Browse all properties in {project.city} to explore similar listings.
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
