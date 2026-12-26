import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "Marketers — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function MarketersPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "marketer", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/marketers" description="A local synthetic marketer directory pattern." items={result.items} title="Marketers" />;
}
