import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-20">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8 lg:py-16">
        <div className="max-w-sm">
          <Link
            className="inline-flex min-h-11 items-center font-serif text-xl font-semibold tracking-tight text-white no-underline"
            href="/"
          >
            Property marketplace
          </Link>
          <p className="mt-3 text-sm leading-7 text-white/75">
            A demonstration Pakistani real estate portal connecting homes, apartments, commercial spaces, projects, agents, and agencies.
          </p>
          <div className="mt-4 space-y-1 text-xs text-white/65">
            <p>Demo Desk: Jinnah Avenue, Blue Area, Islamabad</p>
            <p>Demo Phone: +92 51 0000 100 (Demo)</p>
            <p>Demo Email: desk.demo@example.invalid</p>
          </div>
        </div>
        <nav aria-label="Marketplace" className="grid content-start gap-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-white/55">
            Marketplace
          </h2>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/properties">
            All properties
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/properties?purpose=For%20Sale">
            Properties for sale
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/properties?purpose=For%20Rent">
            Properties for rent
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/projects">
            New projects
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/cities">
            Popular locations
          </Link>
        </nav>
        <nav aria-label="Directory & Guides" className="grid content-start gap-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-white/55">
            Directory & Guides
          </h2>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/agents">
            Agents
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/agencies">
            Agencies
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/articles">
            Articles & guides
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/locations/islamabad">
            Islamabad guide
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/locations/lahore">
            Lahore guide
          </Link>
        </nav>
        <nav aria-label="Information" className="grid content-start gap-1">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-white/55">
            Information
          </h2>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/about">
            About
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/contact">
            Contact
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/privacy">
            Privacy
          </Link>
          <Link className="inline-flex min-h-9 items-center text-sm text-white/80 no-underline hover:text-white" href="/terms">
            Terms
          </Link>
        </nav>
        <p className="border-t border-white/15 pt-5 text-xs leading-6 text-white/60 md:col-span-4">
          Demonstration Notice: All properties, prices, addresses, agents, agencies, projects, and articles in this catalogue are fictional demonstration content and do not represent real-world listings, availability, or verified businesses.
        </p>
      </div>
    </footer>
  );
}
