import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = { title: "Agencies — Synthetic local catalogue", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function AgenciesPage() {
  const result = await createLocalContentRepository(await getApplicationDatabase()).list({ family: "agency", page: 1, pageSize: 20 });
  return <LocalContentCollection baseHref="/agencies" description="Synthetic agency directory cards. No identity or verification is represented." items={result.items} title="Agencies" />;
}
