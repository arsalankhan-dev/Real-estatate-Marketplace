export const metadata = { title: "Pricing — Local demonstration", robots: { index: false, follow: false } };
export default function PricingPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Pricing</h1>
      <p className="mt-5 text-secondary">No commercial plans or prices are published. Any future pricing requires approved package terms and commercial/legal review.</p>
    </main>
  );
}
