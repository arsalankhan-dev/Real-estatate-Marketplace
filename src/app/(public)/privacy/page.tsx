export const metadata = { title: "Privacy — Local demonstration", robots: { index: false, follow: false } };
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Privacy</h1>
      <p className="mt-5 text-secondary">This local demonstration does not collect personal or property-submission data. Final privacy terms and retention practices require qualified review before launch.</p>
    </main>
  );
}
