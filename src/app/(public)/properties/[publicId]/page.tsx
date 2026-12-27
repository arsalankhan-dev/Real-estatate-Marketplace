import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueNotice } from "@/components/catalogue-notice";
import { PropertyImages } from "@/components/public-property-images";
import { StatePanel } from "@/components/state-panel";
import { getPublicPropertyById } from "@/modules/properties/public-catalog";

type PropertyDetailPageProps = Readonly<{
  params: Promise<{ publicId: string }>;
}>;

const getCachedPublicPropertyById = cache(getPublicPropertyById);

function getCanonicalUrl(publicId: string): string {
  const path = `/properties/${encodeURIComponent(publicId)}`;
  const configuredSiteUrl = process.env.PUBLIC_SITE_URL;
  if (!configuredSiteUrl) return path;

  try {
    const base = new URL(configuredSiteUrl);
    if (base.protocol !== "http:" && base.protocol !== "https:") return path;
    return new URL(path, base).toString();
  } catch {
    return path;
  }
}

export async function generateMetadata({
  params,
}: PropertyDetailPageProps): Promise<Metadata> {
  const { publicId } = await params;
  const property = await getCachedPublicPropertyById(publicId);

  if (!property) {
    return {
      title: "Property not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const description = property.description?.trim();
  const isSynthetic = property.publicId.startsWith("synthetic-local-");

  return {
    title: property.title?.trim() || "Property details",
    ...(description ? { description } : {}),
    ...(!isSynthetic
      ? {
          alternates: {
            canonical: getCanonicalUrl(property.publicId),
          },
        }
      : {}),
    robots: {
      index: !isSynthetic,
      follow: !isSynthetic,
    },
  };
}

export default async function PropertyDetailPage({
  params,
}: PropertyDetailPageProps) {
  const { publicId } = await params;
  const property = await getCachedPublicPropertyById(publicId);
  if (!property) notFound();

  const title = property.title?.trim() || "Property details";
  const purpose = property.purpose?.trim();
  const propertyType = property.propertyType?.trim();
  const city = property.cityKey?.trim();
  const description = property.description?.trim();
  const isSynthetic = property.publicId.startsWith("synthetic-local-");

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <nav aria-label="Breadcrumb">
        <ol className="flex list-none flex-wrap items-center gap-2 p-0 text-sm text-secondary">
          <li><Link className="font-medium text-accent underline-offset-4 hover:underline" href="/">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link className="font-medium text-accent underline-offset-4 hover:underline" href="/properties">Properties</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-[12rem] truncate">{title}</li>
        </ol>
      </nav>

      <header className="mt-7 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-4xl">
          {isSynthetic ? (
            <p className="eyebrow mb-3">
              Local test record · not a real listing
            </p>
          ) : null}
          <p className="eyebrow">Property details</p>
          <h1 className="display-heading mt-2 text-4xl leading-tight text-foreground sm:text-5xl lg:text-6xl">
            {title}
          </h1>
          {city ? <p className="mt-3 text-lg font-medium text-secondary">{city}</p> : null}
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
          href="/properties"
        >
          Back to properties
        </Link>
      </header>

      <div className="mt-6">
        <CatalogueNotice />
      </div>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(17rem,0.7fr)] xl:gap-8">
        <section aria-label="Property photography" className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface">
          <PropertyImages
            altFallback={`Image for ${title}`}
            images={property.images}
            mode="gallery"
          />
        </section>
        <aside className="h-fit rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <p className="eyebrow">Listing reference</p>
          <p className="mt-2 break-all font-mono text-sm text-secondary">
            {property.publicId}
          </p>
          <h2 className="mt-7 font-serif text-2xl font-medium tracking-tight text-foreground">
            Property details
          </h2>
          <dl className="mt-4 divide-y divide-border border-t border-border">
            {city ? <div className="grid gap-1 py-3"><dt className="text-xs font-medium text-muted">City or locality</dt><dd className="font-medium text-foreground">{city}</dd></div> : null}
            {purpose ? <div className="grid gap-1 py-3"><dt className="text-xs font-medium text-muted">Purpose</dt><dd className="font-medium text-foreground">{purpose}</dd></div> : null}
            {propertyType ? <div className="grid gap-1 py-3"><dt className="text-xs font-medium text-muted">Property type</dt><dd className="font-medium text-foreground">{propertyType}</dd></div> : null}
          </dl>
        </aside>
      </div>

      {description ? (
        <section
          aria-labelledby="property-description-heading"
          className="mt-7 max-w-4xl rounded-2xl border border-border bg-surface p-5 sm:p-7"
        >
          <h2
            className="font-serif text-2xl font-medium tracking-tight text-foreground"
            id="property-description-heading"
          >
            About this property
          </h2>
          <p className="mt-3 whitespace-pre-line text-secondary">{description}</p>
        </section>
      ) : (
        <div className="mt-10 max-w-3xl">
          <StatePanel title="Description not provided">
            No property description is available for this catalogue record.
          </StatePanel>
        </div>
      )}
    </main>
  );
}
