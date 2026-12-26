import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-9 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr] lg:px-8">
        <div>
          <Link
            className="inline-flex min-h-11 items-center font-semibold tracking-tight text-foreground no-underline"
            href="/"
          >
            Property marketplace
          </Link>
          <p className="mt-2 max-w-sm text-sm text-secondary">
            Find eligible properties and explore local project, professional,
            and editorial previews.
          </p>
        </div>
        <nav aria-label="Explore" className="grid content-start gap-1">
          <h2 className="mb-1 text-sm font-semibold text-foreground">Explore</h2>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/properties">
            Properties
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/projects">
            Projects
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/cities">
            Locations
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/articles">
            Articles
          </Link>
        </nav>
        <nav aria-label="Information" className="grid content-start gap-1">
          <h2 className="mb-1 text-sm font-semibold text-foreground">Information</h2>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/about">
            About
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/contact">
            Contact
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/privacy">
            Privacy
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-secondary hover:text-foreground" href="/terms">
            Terms
          </Link>
        </nav>
        <p className="border-t border-border pt-4 text-xs text-muted md:col-span-3">
          Local demonstration content is labeled and is not a representation of
          real properties, professionals, or organizations.
        </p>
      </div>
    </footer>
  );
}
