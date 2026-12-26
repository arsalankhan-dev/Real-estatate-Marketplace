export const metadata = { title: "Contact — Local demonstration", robots: { index: false, follow: false } };

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8" id="main-content" tabIndex={-1}>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">Contact</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">Get in touch</h1>
      <p className="mt-5 text-secondary">No real phone number, email, address, contact form, or inquiry destination is configured. Personal-data processing and contact channels remain gated.</p>
    </main>
  );
}
