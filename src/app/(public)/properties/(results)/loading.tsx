export default function PropertiesLoading() {
  return (
    <main
      className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Properties
      </h1>
      <div aria-busy="true" className="mt-8" role="status">
        <p className="text-secondary">
          Loading eligible properties and search options…
        </p>
        <span className="sr-only">Property results are loading.</span>
      </div>
    </main>
  );
}
