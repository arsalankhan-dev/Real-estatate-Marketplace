import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "Guides — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";
export default async function GuidesPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "editorial", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/guides" description="Synthetic guide index. No real market or legal guidance." items={result.items} title="Guides" />;
}
