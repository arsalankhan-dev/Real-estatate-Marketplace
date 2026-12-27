import Link from "next/link";
import type { PublicPropertyCard as PropertyCardData } from "@/modules/properties/public-catalog";
import { PropertyImages } from "@/components/public-property-images";

export function PropertyCard({
  property,
}: Readonly<{ property: PropertyCardData }>) {
  const title = property.title?.trim() || "Property details";
  const city = property.cityKey?.trim();
  const purpose = property.purpose?.trim();
  const propertyType = property.propertyType?.trim();

  return (
    <article className="group h-full overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50 motion-reduce:transition-none">
      <Link
        className="block rounded-t-2xl text-foreground no-underline focus-visible:outline-offset-[-3px]"
        href={`/properties/${encodeURIComponent(property.publicId)}`}
      >
        <PropertyImages
          altFallback={`Image for ${title}`}
          images={property.images}
          mode="card"
        />
        <div className="px-5 pt-5">
          {property.isSynthetic ? (
            <p className="eyebrow">Local test record · not a real listing</p>
          ) : null}
          <h2 className="display-heading mt-2 line-clamp-2 text-2xl leading-tight text-foreground transition-colors group-hover:text-accent sm:text-[1.7rem]">
            {title}
          </h2>
        </div>
      </Link>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border px-5 py-4 text-sm">
        {city ? (
          <div className="col-span-2 min-w-0">
            <dt className="text-xs font-medium text-muted">Location</dt>
            <dd className="mt-0.5 truncate font-medium text-foreground">{city}</dd>
          </div>
        ) : null}
        {purpose ? (
          <div className="min-w-0">
            <dt className="text-xs font-medium text-muted">Purpose</dt>
            <dd className="mt-0.5 truncate font-medium text-foreground">{purpose}</dd>
          </div>
        ) : null}
        {propertyType ? (
          <div className="min-w-0">
            <dt className="text-xs font-medium text-muted">Property type</dt>
            <dd className="mt-0.5 truncate font-medium text-foreground">{propertyType}</dd>
          </div>
        ) : null}
        <div className="col-span-2 min-w-0">
          <dt className="text-xs font-medium text-muted">Listing reference</dt>
          <dd className="mt-0.5 truncate font-mono text-xs text-secondary">{property.publicId}</dd>
        </div>
      </dl>
    </article>
  );
}
