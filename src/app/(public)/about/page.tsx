export const metadata = { title: "About — Local demonstration", robots: { index: false, follow: false } };

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">Company information</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">About</h1>
      <p className="mt-5 text-secondary">This local demonstration presents an original property-discovery experience with synthetic content. Real company history, staff, registrations, and commercial claims have not been supplied.</p>
    </main>
  );
}
