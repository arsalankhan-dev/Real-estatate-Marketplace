export const metadata = { title: "Area unit reference — Synthetic tool", robots: { index: false, follow: false } };

export default function ConverterPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Area unit reference</h1>
      <p className="mt-4 text-secondary">This local page is intentionally read-only. A conversion formula, source, rounding rules, and disclaimer have not been approved.</p>
      <div role="status" className="mt-6 rounded-2xl border border-border bg-surface p-6 text-secondary">
        No conversion result is available.
      </div>
    </main>
  );
}
