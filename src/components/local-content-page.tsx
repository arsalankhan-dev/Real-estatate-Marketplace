import Link from "next/link";
import type {
  LocalContentEntryDetail,
  LocalContentEntrySummary,
} from "@/modules/local-content/contracts";
import { StatePanel } from "@/components/state-panel";

export function LocalContentNotice() {
  return (
    <p className="rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm text-secondary">
      This local demonstration uses clearly synthetic content and may not
      represent real listings, organizations, locations, or market facts.
    </p>
  );
}

function collectionEntryHref(
  item: LocalContentEntrySummary,
  baseHref: string,
  detailHref?: (item: LocalContentEntrySummary) => string,
): string {
  if (detailHref) return detailHref(item);

  const slug = encodeURIComponent(item.slug);
  if (item.family === "location") {
    return baseHref === "/cities"
      ? `/cities/${slug}/guide`
      : `/locations/${slug}`;
  }

  return `${baseHref}/${slug}`;
}

function relatedEntryHref(
  entry: LocalContentEntryDetail,
  relatedEntry: LocalContentEntrySummary,
  relationship: LocalContentEntryDetail["relatedEntries"][number]["relationship"],
): string {
  const citySlug = encodeURIComponent(entry.slug);
  const relatedSlug = encodeURIComponent(relatedEntry.slug);

  if (
    entry.family === "location" &&
    relatedEntry.family === "location" &&
    relationship === "parent"
  ) {
    return `/areas/${citySlug}/${relatedSlug}`;
  }

  if (
    entry.family === "location" &&
    relatedEntry.family === "location" &&
    relationship === "associated_with"
  ) {
    return `/cities/${citySlug}/societies/${relatedSlug}`;
  }

  return genericEntryHref(relatedEntry);
}

function genericEntryHref(item: LocalContentEntrySummary): string {
  const slug = encodeURIComponent(item.slug);
  if (item.family === "project") return `/projects/${slug}`;
  if (item.family === "developer") return `/developers/${slug}`;
  if (item.family === "marketer") return `/marketers/${slug}`;
  if (item.family === "agent") return `/agents/${slug}`;
  if (item.family === "agency") return `/agencies/${slug}`;
  if (item.family === "editorial") return `/articles/${slug}`;
  if (item.family === "author") return `/authors/${slug}`;
  if (item.family === "location") return `/locations/${slug}`;
  return "/about";
}

const DEMO_IMAGES: Readonly<Record<string, string>> = {
  "local-project-green-courtyard": "/demo/projects/cedar-garden.jpg",
  "local-project-riverstone-demo": "/demo/projects/riverstone-heights.jpg",
  "local-project-horizon-demo": "/demo/projects/horizon-business-park.jpg",
  "local-agent-example": "/demo/agents/aariz-khan.jpg",
  "local-agent-example-two": "/demo/agents/hira-shah.jpg",
  "local-agent-example-three": "/demo/agents/omar-malik.jpg",
  "local-agency-example": "/demo/agencies/aariz-property-consultants.jpg",
  "local-agency-example-two": "/demo/agencies/haven-and-key.jpg",
};

function DemoImage({
  publicId,
  title,
  detail = false,
}: Readonly<{ publicId: string; title: string; detail?: boolean }>) {
  const src = DEMO_IMAGES[publicId];
  if (!src) return null;
  return (
    <div className={detail ? "mt-6" : "mt-4"}>
      {/* A local demonstration image: not a claim about a real person or property. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={`Demo presentation image for ${title}`}
        className={detail
          ? "aspect-[16/9] w-full rounded-2xl object-cover"
          : "aspect-[4/3] w-full rounded-xl object-cover"}
        src={src}
      />
    </div>
  );
}

export function LocalContentCollection({
  title,
  description,
  items,
  baseHref,
  detailHref,
}: Readonly<{
  title: string;
  description: string;
  items: readonly LocalContentEntrySummary[];
  baseHref: string;
  detailHref?: (item: LocalContentEntrySummary) => string;
}>) {
  return (
    <main
      className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
          Synthetic local catalogue
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {title}
        </h1>
        <p className="mt-3 text-secondary">{description}</p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      {items.length === 0 ? (
        <div className="mt-8">
          <StatePanel title="No entries to show yet">
            There are no synthetic entries in this local family.
          </StatePanel>
        </div>
      ) : (
        <ul className="mt-8 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.publicId}>
              <article className="h-full rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">
                  {item.family}
                </p>
                <DemoImage publicId={item.publicId} title={item.title} />
                <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
                  {item.title}
                </h2>
                <p className="mt-3 text-sm text-secondary">{item.summary}</p>
                <Link
                  aria-label={`View details for ${item.title}`}
                  className="mt-4 inline-flex min-h-11 items-center rounded-lg font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
                  href={collectionEntryHref(item, baseHref, detailHref)}
                >
                  View details
                </Link>
              </article>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function LocalContentDetail({
  entry,
  backHref,
  backLabel,
}: Readonly<{
  entry: LocalContentEntryDetail;
  backHref: string;
  backLabel: string;
}>) {
  return (
    <main
      className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <nav aria-label="Back to catalogue" className="text-sm text-secondary">
        <Link
          className="inline-flex min-h-11 items-center rounded-lg font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
          href={backHref}
        >
          {backLabel}
        </Link>
      </nav>
      <header className="mt-5">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
          Synthetic local {entry.family}
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {entry.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-secondary">{entry.summary}</p>
      </header>
      <div className="mt-6">
        <LocalContentNotice />
      </div>
      <DemoImage detail publicId={entry.publicId} title={entry.title} />
      <article className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8">
        <p className="whitespace-pre-line leading-7 text-secondary">{entry.body}</p>
      </article>
      {entry.relatedEntries.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-8">
          <h2
            className="text-2xl font-semibold tracking-tight text-foreground"
            id="related-heading"
          >
            Related synthetic entries
          </h2>
          <ul className="mt-4 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
            {entry.relatedEntries.map((related) => (
              <li
                className="rounded-xl border border-border bg-surface p-4"
                key={related.entry.publicId}
              >
                <p className="text-xs font-semibold uppercase text-accent">
                  {related.relationship.replaceAll("_", " ")}
                </p>
                <Link
                  aria-label={`Open related entry ${related.entry.title}`}
                  className="mt-1 inline-flex min-h-11 items-center rounded-lg font-semibold text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
                  href={relatedEntryHref(entry, related.entry, related.relationship)}
                >
                  {related.entry.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
