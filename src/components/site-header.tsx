import Link from "next/link";

const navigationLinks = [
  { href: "/properties", label: "Properties" },
  { href: "/projects", label: "Projects" },
  { href: "/agents", label: "Agents" },
  { href: "/agencies", label: "Agencies" },
  { href: "/articles", label: "Articles" },
  { href: "/cities", label: "Locations" },
] as const;

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-[4.5rem] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          aria-label="Property marketplace home"
          className="group inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg text-foreground no-underline"
          href="/"
        >
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-xl bg-accent font-serif text-xl font-semibold text-accent-contrast"
          >
            P
          </span>
          <span className="grid gap-0.5 leading-tight">
            <span className="text-sm font-bold tracking-[0.03em] sm:text-base">
              Property marketplace
            </span>
            <span className="text-[0.68rem] font-medium tracking-wide text-muted">
              Real estate in Pakistan · Demo
            </span>
          </span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {navigationLinks.map((item) => (
            <Link
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-[0.86rem] font-medium text-secondary no-underline transition-colors hover:text-accent xl:px-3"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border px-3.5 text-sm font-medium text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
            href="/properties"
          >
            Search
          </Link>
          <Link
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-contrast no-underline transition-opacity hover:opacity-90"
            href="/agents"
          >
            Find an agent
          </Link>
        </div>
        <details className="relative ml-auto lg:hidden">
          <summary
            aria-label="Main navigation menu"
            className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-subtle focus-visible:outline-offset-2"
            role="button"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <span className="sr-only">Menu</span>
          </summary>
          <nav
            aria-label="Mobile navigation"
            className="absolute right-0 top-full mt-2 grid w-[min(18rem,calc(100vw-2rem))] gap-1 rounded-xl border border-border bg-surface p-2 shadow-lg"
          >
            {navigationLinks.map((item) => (
              <Link
                className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-secondary no-underline transition-colors hover:bg-surface-subtle hover:text-foreground"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
            <Link
              className="mt-1 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-3 font-semibold text-accent-contrast no-underline"
              href="/properties"
            >
              Browse properties
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
