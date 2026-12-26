import Link from "next/link";

const navigationLinks = [
  { href: "/properties", label: "Properties" },
  { href: "/projects", label: "Projects" },
  { href: "/agents", label: "Agents" },
  { href: "/agencies", label: "Agencies" },
  { href: "/articles", label: "Articles" },
  { href: "/cities", label: "Cities" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-3 py-1.5 sm:px-6 sm:py-2.5 lg:px-6">
        <Link
          aria-label="Property marketplace home"
          className="group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-foreground no-underline sm:gap-3"
          href="/"
        >
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-contrast shadow-sm sm:size-10"
          >
            P
          </span>
          <span className="grid leading-tight">
            <span className="font-semibold tracking-tight">Property marketplace</span>
            <span className="hidden pt-0.5 text-xs font-normal text-muted sm:block">
              Find your next place
            </span>
          </span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {navigationLinks.map((item) => (
            <Link
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-secondary transition-colors hover:bg-surface-subtle hover:text-foreground"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-secondary transition-colors hover:bg-surface-subtle hover:text-foreground"
            href="/admin/login"
          >
            Admin
          </Link>
        </nav>
        <details className="relative ml-auto md:hidden">
          <summary
            aria-label="Main navigation menu"
            className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-border text-foreground focus-visible:outline-offset-2"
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
            className="absolute right-0 top-full mt-2 grid w-56 gap-1 rounded-2xl border border-border bg-surface p-2 shadow-lg"
          >
            {navigationLinks.map((item) => (
              <Link
                className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-secondary transition-colors hover:bg-surface-subtle hover:text-foreground"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
            <Link
              className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-secondary transition-colors hover:bg-surface-subtle hover:text-foreground"
              href="/admin/login"
            >
              Admin sign-in
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
