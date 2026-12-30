import type { Metadata } from "next";
import { cache } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueNotice } from "@/components/catalogue-notice";
import { PropertyGallery } from "@/components/property-gallery";
import { StatePanel } from "@/components/state-panel";
import { formatPkr } from "@/modules/properties/formatting";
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
  const isDemoOrSynthetic =
    property.isDemo || property.publicId.startsWith("synthetic-local-");

  return {
    title: property.title?.trim() || "Property details",
    ...(description ? { description } : {}),
    ...(!isDemoOrSynthetic
      ? {
          alternates: {
            canonical: getCanonicalUrl(property.publicId),
          },
        }
      : {}),
    robots: {
      index: !isDemoOrSynthetic,
      follow: !isDemoOrSynthetic,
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
  const category = property.category?.trim();
  const city = property.cityKey?.trim();
  const area = property.areaKey?.trim();
  const locationLabel =
    area && city && area.toLowerCase() !== city.toLowerCase()
      ? `${area}, ${city}`
      : city || area || null;
  const description = property.description?.trim();
  const priceLabel = formatPkr(property.pricePkr, purpose);
  const sizeLabel =
    property.areaSize && property.areaUnit
      ? `${property.areaSize} ${property.areaUnit}`
      : null;

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <nav aria-label="Breadcrumb">
        <ol className="flex list-none flex-wrap items-center gap-2 p-0 text-sm text-secondary">
          <li>
            <Link className="font-medium text-accent underline-offset-4 hover:underline" href="/">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link className="font-medium text-accent underline-offset-4 hover:underline" href="/properties">
              Properties
            </Link>
          </li>
          {property.location ? (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  className="font-medium text-accent underline-offset-4 hover:underline"
                  href={`/locations/${encodeURIComponent(property.location.slug)}`}
                >
                  {property.location.title}
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-[14rem] truncate">
            {title}
          </li>
        </ol>
      </nav>

      <header className="mt-6 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-4xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {purpose ? (
              <span className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-accent-contrast">
                {purpose}
              </span>
            ) : null}
            {category || propertyType ? (
              <span className="rounded-md border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground">
                {category ?? propertyType}
              </span>
            ) : null}
            {property.isSynthetic || property.isDemo ? (
              <span className="rounded-md border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-secondary">
                Demonstration listing · not a real offer
              </span>
            ) : null}
          </div>
          <h1 className="display-heading text-3xl leading-tight text-foreground sm:text-5xl">
            {title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            {priceLabel ? (
              <p className="text-2xl font-bold tracking-tight text-accent sm:text-3xl">
                {priceLabel}
              </p>
            ) : null}
            {locationLabel ? (
              <p className="text-base font-medium text-secondary sm:text-lg">
                {locationLabel}
              </p>
            ) : null}
          </div>
          {property.demoAddress ? (
            <p className="mt-1.5 text-sm text-muted">{property.demoAddress}</p>
          ) : null}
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

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,0.75fr)] xl:gap-8">
        <section
          aria-label="Property photography"
          className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface"
        >
          <PropertyGallery
            altFallback={`Image for ${title}`}
            images={property.images}
          />
        </section>

        <aside className="grid gap-5">
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <p className="eyebrow">Key specifications</p>
            <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground">
              Property details
            </h2>
            <dl className="mt-4 divide-y divide-border border-t border-border text-sm">
              {priceLabel ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Price (Demo)</dt>
                  <dd className="font-bold text-accent">{priceLabel}</dd>
                </div>
              ) : null}
              {sizeLabel ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Area</dt>
                  <dd className="font-semibold text-foreground">{sizeLabel}</dd>
                </div>
              ) : null}
              {property.bedrooms !== null ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Bedrooms</dt>
                  <dd className="font-semibold text-foreground">{property.bedrooms}</dd>
                </div>
              ) : null}
              {property.bathrooms !== null ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Bathrooms</dt>
                  <dd className="font-semibold text-foreground">{property.bathrooms}</dd>
                </div>
              ) : null}
              {city ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">City</dt>
                  <dd className="font-semibold text-foreground">{city}</dd>
                </div>
              ) : null}
              {area ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Area / Sector</dt>
                  <dd className="font-semibold text-foreground">{area}</dd>
                </div>
              ) : null}
              {purpose ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Purpose</dt>
                  <dd className="font-semibold text-foreground">{purpose}</dd>
                </div>
              ) : null}
              {category || propertyType ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Category</dt>
                  <dd className="font-semibold text-foreground">
                    {category ?? propertyType}
                  </dd>
                </div>
              ) : null}
              {property.availabilityState ? (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Status</dt>
                  <dd className="font-semibold text-foreground">
                    {property.availabilityState}
                  </dd>
                </div>
              ) : null}
              <div className="grid gap-1 py-3">
                <dt className="text-xs font-medium text-muted">Listing reference</dt>
                <dd className="break-all font-mono text-xs text-secondary">
                  {property.publicId}
                </dd>
              </div>
            </dl>
          </div>

          {property.agent ? (
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <p className="eyebrow">Listed by (Demo)</p>
              <div className="mt-3 flex items-center gap-3.5">
                {property.agent.imageUrl ? (
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-border bg-surface-subtle">
                    <Image
                      alt={property.agent.title}
                      className="object-cover"
                      fill
                      sizes="56px"
                      src={property.agent.imageUrl}
                    />
                  </div>
                ) : null}
                <div className="min-w-0">
                  <Link
                    className="block truncate font-serif text-lg font-semibold text-foreground no-underline hover:text-accent"
                    href={`/agents/${encodeURIComponent(property.agent.slug)}`}
                  >
                    {property.agent.title}
                  </Link>
                  {property.agent.subtitle ? (
                    <p className="truncate text-xs text-secondary">
                      {property.agent.subtitle}
                    </p>
                  ) : null}
                </div>
              </div>
              {property.agent.demoPhone || property.agent.demoEmail ? (
                <div className="mt-4 space-y-1 border-t border-border pt-3 text-xs text-secondary">
                  {property.agent.demoPhone ? (
                    <p>Phone: {property.agent.demoPhone}</p>
                  ) : null}
                  {property.agent.demoEmail ? (
                    <p className="truncate">Email: {property.agent.demoEmail}</p>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast no-underline hover:opacity-90"
                  href={`/agents/${encodeURIComponent(property.agent.slug)}`}
                >
                  View agent profile
                </Link>
                {property.agency ? (
                  <Link
                    className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground no-underline hover:border-accent hover:text-accent"
                    href={`/agencies/${encodeURIComponent(property.agency.slug)}`}
                  >
                    {property.agency.title}
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {property.project ? (
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <p className="eyebrow">Part of project (Demo)</p>
              <Link
                className="mt-2 block font-serif text-xl font-medium text-foreground no-underline hover:text-accent"
                href={`/projects/${encodeURIComponent(property.project.slug)}`}
              >
                {property.project.title} →
              </Link>
              {property.project.subtitle ? (
                <p className="mt-1 text-xs text-secondary">
                  {property.project.subtitle}
                </p>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {description ? (
          <section
            aria-labelledby="property-description-heading"
            className="rounded-2xl border border-border bg-surface p-5 sm:p-7 lg:col-span-2"
          >
            <h2
              className="font-serif text-2xl font-medium tracking-tight text-foreground"
              id="property-description-heading"
            >
              Description
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-secondary sm:text-base">
              {description}
            </p>
          </section>
        ) : (
          <div className="lg:col-span-2">
            <StatePanel title="No additional description">
              No extra description was provided for this demonstration property.
            </StatePanel>
          </div>
        )}

        {property.features.length > 0 ? (
          <section
            aria-labelledby="property-features-heading"
            className="rounded-2xl border border-border bg-surface p-5 sm:p-7"
          >
            <h2
              className="font-serif text-2xl font-medium tracking-tight text-foreground"
              id="property-features-heading"
            >
              Features & amenities
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2 p-0 list-none">
              {property.features.map((feat) => (
                <li
                  className="rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-foreground"
                  key={feat}
                >
                  {feat}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
