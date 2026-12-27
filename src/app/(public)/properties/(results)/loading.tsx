export default function PropertiesLoading() {
  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <p className="eyebrow">Property discovery</p>
      <h1 className="display-heading mt-3 text-4xl text-foreground sm:text-5xl">
        Properties
      </h1>
      <div aria-busy="true" className="mt-8 grid gap-4" role="status">
        <p className="text-secondary">
          Loading properties and search options…
        </p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4" key={item}>
              <div className="aspect-[4/3] animate-pulse rounded-lg bg-surface-subtle" />
              <div className="h-5 w-2/3 animate-pulse rounded bg-surface-subtle" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
        <span className="sr-only">Property results are loading.</span>
      </div>
    </main>
  );
}
