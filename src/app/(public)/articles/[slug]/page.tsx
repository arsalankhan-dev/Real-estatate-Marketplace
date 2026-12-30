import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalContentNotice } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { getArticleBySlug } from "@/lib/db/marketplace-directory-repository";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getArticleBySlug(await getApplicationDatabase(), slug);
  if (!data) return { title: "Article not found", robots: { index: false, follow: false } };
  return {
    title: `${data.article.title} — Demonstration article`,
    description: data.article.summary,
    robots: { index: false, follow: false },
  };
}

export default async function ArticleDetailPage({ params }: Props) {
  const { slug } = await params;
  const data = await getArticleBySlug(await getApplicationDatabase(), slug);
  if (!data) notFound();

  const { article, relatedArticles } = data;

  return (
    <main
      className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <nav aria-label="Breadcrumb">
        <ol className="flex list-none flex-wrap items-center gap-2 p-0 text-sm text-secondary">
          <li><Link className="font-medium text-accent hover:underline" href="/">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link className="font-medium text-accent hover:underline" href="/articles">Articles</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-[16rem] truncate">{article.title}</li>
        </ol>
      </nav>

      <article className="mt-6">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
            <span>{article.category}</span>
            <span aria-hidden="true">·</span>
            <span className="text-muted">{article.publishedDateLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-muted">{article.readingTime}</span>
          </div>
          <h1 className="display-heading mt-3 text-3xl leading-tight text-foreground sm:text-5xl">
            {article.title}
          </h1>
          <p className="mt-3 text-base text-secondary">{article.summary}</p>
          <p className="mt-2 text-xs font-medium text-muted">By {article.authorName}</p>
        </header>

        <div className="mt-5">
          <LocalContentNotice />
        </div>

        {article.coverImage ? (
          <div className="relative mt-6 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border bg-surface-subtle">
            <Image
              alt={`Cover image for ${article.title}`}
              className="object-cover"
              fill
              priority
              sizes="(min-width: 1024px) 1000px, 100vw"
              src={article.coverImage}
            />
          </div>
        ) : null}

        <div className="mt-8 space-y-5 rounded-2xl border border-border bg-surface p-6 text-base leading-8 text-foreground sm:p-8">
          {article.body.split("\n\n").map((paragraph, idx) => (
            <p className="text-secondary" key={idx}>
              {paragraph}
            </p>
          ))}
        </div>
      </article>

      {relatedArticles.length > 0 ? (
        <section aria-labelledby="related-articles-heading" className="mt-12">
          <h2 className="display-heading text-2xl text-foreground sm:text-3xl" id="related-articles-heading">
            More guides
          </h2>
          <ul className="mt-5 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
            {relatedArticles.map((rel) => (
              <li key={rel.publicId}>
                <Link
                  className="block h-full rounded-2xl border border-border bg-surface p-5 text-foreground no-underline transition-colors hover:border-accent/50"
                  href={`/articles/${encodeURIComponent(rel.slug)}`}
                >
                  <p className="eyebrow">{rel.category}</p>
                  <h3 className="mt-2 font-serif text-lg font-medium text-foreground">
                    {rel.title}
                  </h3>
                  <p className="mt-2 text-xs text-secondary line-clamp-2">{rel.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
