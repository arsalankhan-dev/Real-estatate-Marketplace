export const metadata = { title: "Construction estimator — Synthetic tool", robots: { index: false, follow: false } };

export default function ConstructionToolPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Construction cost estimator</h1>
      <p className="mt-4 text-secondary">This local route has no published estimate. Formula, source data, area units, finish tiers, currency, freshness, and legal disclaimers are pending approval.</p>
      <div role="status" className="mt-6 rounded-2xl border border-border bg-surface p-6 text-secondary">
        Estimates are unavailable.
      </div>
    </main>
  );
}
