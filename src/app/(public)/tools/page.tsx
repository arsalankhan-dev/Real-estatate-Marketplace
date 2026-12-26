import Link from "next/link";

export const metadata = { title: "Tools — Synthetic local catalogue", robots: { index: false, follow: false } };

export default function ToolsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">Synthetic local tools</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">Tools</h1>
        <p className="mt-3 max-w-2xl text-secondary">Tool routes are available, but financial, tax, and construction formulas are not presented until an approved data contract exists.</p>
      </header>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Link className="rounded-2xl border border-border bg-surface p-5 no-underline shadow-sm hover:border-accent" href="/tools/converter">
          <h2 className="text-xl font-semibold text-foreground">Area unit reference</h2>
          <p className="mt-2 text-secondary">Local reference screen without an approved market conversion result.</p>
        </Link>
        <Link className="rounded-2xl border border-border bg-surface p-5 no-underline shadow-sm hover:border-accent" href="/tools/construction">
          <h2 className="text-xl font-semibold text-foreground">Construction cost estimator</h2>
          <p className="mt-2 text-secondary">No estimate is shown until formula, source, and disclaimer contracts are approved.</p>
        </Link>
      </div>
    </main>
  );
}
