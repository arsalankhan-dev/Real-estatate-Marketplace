import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "News — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";
export default async function NewsPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "editorial", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/news" description="Synthetic editorial index. No live news or market claims." items={result.items} title="News" />;
}
