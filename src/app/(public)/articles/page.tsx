import Image from "next/image";
import Link from "next/link";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { listArticles } from "@/lib/db/marketplace-directory-repository";

export const metadata = {
  title: "Articles & Guides — Demonstration editorial",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  const articles = await listArticles(await getApplicationDatabase(), 50);

  return (
    <main
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <header className="max-w-3xl">
        <p className="eyebrow">Real estate guides · Demonstration</p>
        <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
          Articles & Guides
        </h1>
        <p className="mt-3 text-base leading-7 text-secondary">
          Practical demonstration articles covering buying property in Pakistan, Islamabad sectors, documentation, plots, apartments, and rentals.
        </p>
        <div className="mt-5">
          <LocalContentNotice />
        </div>
      </header>

      <ul className="mt-8 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <li key={article.publicId}>
            <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-accent/50">
              <Link
                className="flex flex-1 flex-col text-foreground no-underline"
                href={`/articles/${encodeURIComponent(article.slug)}`}
              >
                <div className="relative aspect-[16/10] w-full bg-surface-subtle">
                  {article.coverImage ? (
                    <Image
                      alt={`Cover image for ${article.title}`}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      src={article.coverImage}
                    />
                  ) : null}
                  <span className="absolute left-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                    {article.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-medium text-muted">
                    {article.publishedDateLabel} · {article.readingTime}
                  </p>
                  <h2 className="display-heading mt-2 text-2xl leading-snug text-foreground group-hover:text-accent">
                    {article.title}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-secondary">
                    {article.summary}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                    Read article <span aria-hidden="true">→</span>
                  </span>
                </div>
              </Link>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
