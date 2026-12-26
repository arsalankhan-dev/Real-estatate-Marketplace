export const metadata = { title: "Help — Local demonstration", robots: { index: false, follow: false } };
export default function HelpPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Help</h1>
      <p className="mt-5 text-secondary">Use the property search to browse eligible local demonstration records. Draft, unpublished, and archived property records are not public.</p>
    </main>
  );
}
