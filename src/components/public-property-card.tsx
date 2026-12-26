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
    <article className="group h-full overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none">
      <Link
        className="block rounded-t-2xl text-foreground no-underline focus-visible:outline-offset-[-3px]"
        href={`/properties/${encodeURIComponent(property.publicId)}`}
      >
        {property.isSynthetic ? (
          <p className="mx-4 mt-4 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
            Synthetic local property
          </p>
        ) : null}
        <PropertyImages
          altFallback={`Image for ${title}`}
          images={property.images}
          mode="card"
        />
        <div className="px-4 pt-4">
          <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight transition-colors group-hover:text-accent sm:text-xl">
            {title}
          </h2>
        </div>
      </Link>
      {city || purpose || propertyType ? (
        <dl className="flex flex-wrap gap-2 px-4 pb-5 pt-3 text-sm">
          {city ? (
            <div className="rounded-full bg-surface-subtle px-3 py-1 text-secondary">
              <dt className="sr-only">City</dt>
              <dd>{city}</dd>
            </div>
          ) : null}
          {purpose ? (
            <div className="rounded-full border border-border px-3 py-1 text-secondary">
              <dt className="sr-only">Purpose</dt>
              <dd>{purpose}</dd>
            </div>
          ) : null}
          {propertyType ? (
            <div className="rounded-full border border-border px-3 py-1 text-secondary">
              <dt className="sr-only">Property type</dt>
              <dd>{propertyType}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <div className="px-4 pb-4 pt-2">
          <span className="sr-only">Property catalogue record</span>
        </div>
      )}
    </article>
  );
}
