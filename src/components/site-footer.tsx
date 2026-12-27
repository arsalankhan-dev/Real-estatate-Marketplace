import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-20">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr] lg:px-8 lg:py-16">
        <div className="max-w-sm">
          <Link
            className="inline-flex min-h-11 items-center font-serif text-xl font-semibold tracking-tight text-white no-underline"
            href="/"
          >
            Property marketplace
          </Link>
          <p className="mt-3 text-sm leading-7 text-white/70">
            A clearer way to explore property in Pakistan.
          </p>
        </div>
        <nav aria-label="Explore" className="grid content-start gap-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-white/55">Explore</h2>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/properties">
            Properties
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/projects">
            Projects
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/cities">
            Locations
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/articles">
            Articles
          </Link>
        </nav>
        <nav aria-label="Information" className="grid content-start gap-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-white/55">Information</h2>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/about">
            About
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/contact">
            Contact
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/privacy">
            Privacy
          </Link>
          <Link className="inline-flex min-h-10 items-center text-sm text-white/80 no-underline hover:text-white" href="/terms">
            Terms
          </Link>
        </nav>
        <p className="border-t border-white/15 pt-5 text-xs leading-6 text-white/55 md:col-span-3">
          Local demonstration content is labeled and is not a representation of
          real properties, professionals, or organizations.
        </p>
      </div>
    </footer>
  );
}
