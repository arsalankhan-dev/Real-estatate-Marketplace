import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "Articles — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "editorial", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/articles" description="Original synthetic editorial entries for local testing." items={result.items} title="Articles" />;
}
