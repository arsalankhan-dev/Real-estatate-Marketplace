export const metadata = { title: "Advertising — Local demonstration", robots: { index: false, follow: false } };
export default function AdvertisingPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Advertising</h1>
      <p className="mt-5 text-secondary">No advertising packages, prices, ordering, or public submissions are configured in this local demonstration.</p>
    </main>
  );
}
