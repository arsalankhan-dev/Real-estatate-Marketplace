import type { ReactNode } from "react";
import Link from "next/link";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";

export async function AdminShell({
  children,
}: Readonly<{ children: ReactNode }>) {
  const authState = await getAdminAuthState();
  const authenticated = authState.status === "authenticated";
  const canReadProperties =
    authenticated &&
    hasAdminCapability(authState.principal, "properties:read");
  const canReadContent =
    authenticated && hasAdminCapability(authState.principal, "content:read");
  const workspaceHref = canReadProperties
    ? "/admin"
    : canReadContent
      ? "/admin/content"
      : "/admin/login";

  return (
    <div className="admin-content-boundary flex min-h-screen flex-col bg-background">
      <a
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 text-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        href="#admin-main"
      >
        Skip to admin content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex min-h-[4.5rem] w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link className="inline-flex min-h-11 items-center gap-3 rounded-lg text-foreground no-underline" href={workspaceHref}>
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-xl bg-accent font-serif text-xl font-semibold text-accent-contrast"
            >
              P
            </span>
            <span className="grid gap-0.5 leading-tight">
              <span className="text-sm font-bold tracking-[0.035em] sm:text-base">Property marketplace</span>
              <span className="text-[0.68rem] font-medium tracking-wide text-muted">
                Private administration
              </span>
            </span>
          </Link>
          {authenticated && (canReadProperties || canReadContent) ? (
            <nav aria-label="Admin workspaces" className="flex flex-wrap gap-2">
              {canReadProperties ? (
                <Link
                  className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
                  href="/admin"
                >
                  Properties
                </Link>
              ) : null}
              {canReadContent ? (
                <Link
                  className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground no-underline transition-colors hover:border-accent hover:text-accent"
                  href="/admin/content"
                >
                  Content
                </Link>
              ) : null}
            </nav>
          ) : (
            <span className="text-sm font-medium text-muted">
              Sign-in required
            </span>
          )}
        </div>
      </header>
      <main
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
        id="admin-main"
        tabIndex={-1}
      >
        {children}
      </main>
      <footer className="border-t border-border bg-surface px-4 py-5 text-center text-xs text-muted">
        Private administration · Property marketplace
      </footer>
    </div>
  );
}
