import Link from "next/link";
import type { PublicPropertyCard as PropertyCardData } from "@/modules/properties/public-catalog";
import { formatPkr } from "@/modules/properties/formatting";
import { PropertyImages } from "@/components/public-property-images";

export function PropertyCard({
  property,
}: Readonly<{ property: PropertyCardData }>) {
  const title = property.title?.trim() || "Property details";
  const city = property.cityKey?.trim();
  const area = property.areaKey?.trim();
  const locationLabel =
    area && city && area.toLowerCase() !== city.toLowerCase()
      ? `${area}, ${city}`
      : city || area || null;
  const purpose = property.purpose?.trim();
  const category = property.category?.trim() || property.propertyType?.trim();
  const priceLabel = formatPkr(property.pricePkr, purpose);
  const sizeLabel =
    property.areaSize && property.areaUnit
      ? `${property.areaSize} ${property.areaUnit}`
      : null;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50 motion-reduce:transition-none">
      <Link
        className="block flex-1 text-foreground no-underline focus-visible:outline-offset-[-3px]"
        href={`/properties/${encodeURIComponent(property.publicId)}`}
      >
        <div className="relative">
          <PropertyImages
            altFallback={`Image for ${title}`}
            images={property.images}
            mode="card"
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {purpose ? (
              <span className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-accent-contrast shadow-sm">
                {purpose}
              </span>
            ) : null}
            {category ? (
              <span className="rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {category}
              </span>
            ) : null}
          </div>
        </div>
        <div className="p-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {priceLabel ? (
              <p className="text-lg font-bold tracking-tight text-accent sm:text-xl">
                {priceLabel}
              </p>
            ) : (
              <p className="text-sm font-medium text-secondary">Price on inquiry</p>
            )}
            {property.isSynthetic || property.isDemo ? (
              <span className="rounded border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-secondary">
                Demo listing
              </span>
            ) : null}
          </div>
          <h2 className="display-heading mt-2 line-clamp-2 text-xl leading-snug text-foreground transition-colors group-hover:text-accent sm:text-2xl">
            {title}
          </h2>
          {locationLabel ? (
            <p className="mt-1.5 truncate text-sm text-secondary">{locationLabel}</p>
          ) : null}
        </div>
      </Link>
      <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border px-5 py-3.5 text-xs">
        <div className="min-w-0">
          <dt className="font-medium text-muted">Area</dt>
          <dd className="mt-0.5 truncate font-semibold text-foreground">
            {sizeLabel ?? "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-medium text-muted">Beds</dt>
          <dd className="mt-0.5 truncate font-semibold text-foreground">
            {property.bedrooms !== null && property.bedrooms !== undefined
              ? property.bedrooms
              : "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-medium text-muted">Baths</dt>
          <dd className="mt-0.5 truncate font-semibold text-foreground">
            {property.bathrooms !== null && property.bathrooms !== undefined
              ? property.bathrooms
              : "—"}
          </dd>
        </div>
      </dl>
    </article>
  );
}
