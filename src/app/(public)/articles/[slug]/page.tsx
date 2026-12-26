import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const dynamic = "force-dynamic";

export default async function ArticleDetailPage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const entry = await createLocalContentRepository(await getApplicationDatabase()).getBySlug("editorial", slug);
  if (!entry) notFound();
  return <LocalContentDetail backHref="/articles" backLabel="Back to articles" entry={entry} />;
}
