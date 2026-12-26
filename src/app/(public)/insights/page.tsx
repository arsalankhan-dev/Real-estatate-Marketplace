import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "Insights — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";
export default async function InsightsPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "editorial", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/insights" description="Synthetic insight index. No verified market analysis." items={result.items} title="Insights" />;
}
