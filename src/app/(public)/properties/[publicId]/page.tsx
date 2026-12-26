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
      className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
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

      <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          {isSynthetic ? (
            <p className="mb-3 inline-flex rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
              Synthetic local property
            </p>
          ) : null}
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
            Property details
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          {city ? <p className="mt-3 text-lg text-secondary">{city}</p> : null}
        </div>
        <Link
          className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 font-semibold text-foreground no-underline transition-colors hover:bg-surface-subtle"
          href="/properties"
        >
          Browse properties
        </Link>
      </header>

      <div className="mt-6">
        <CatalogueNotice />
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(16rem,0.75fr)]">
        <section aria-label="Property images" className="min-w-0">
          <PropertyImages
            altFallback={`Image for ${title}`}
            images={property.images}
            mode="gallery"
          />
        </section>
        <aside className="h-fit rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent">
            Listing summary
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
            Property overview
          </h2>
          <dl className="mt-5 divide-y divide-border">
            {city ? <div className="grid gap-1 py-3 first:pt-0"><dt className="text-sm text-muted">City or locality</dt><dd className="font-medium text-foreground">{city}</dd></div> : null}
            {purpose ? <div className="grid gap-1 py-3"><dt className="text-sm text-muted">Purpose</dt><dd className="font-medium text-foreground">{purpose}</dd></div> : null}
            {propertyType ? <div className="grid gap-1 py-3 last:pb-0"><dt className="text-sm text-muted">Property type</dt><dd className="font-medium text-foreground">{propertyType}</dd></div> : null}
          </dl>
        </aside>
      </div>

      {description ? (
        <section
          aria-labelledby="property-description-heading"
          className="mt-7 max-w-4xl rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7"
        >
          <h2
            className="text-xl font-semibold tracking-tight text-foreground"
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
