import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const dynamic = "force-dynamic";

export default async function MarketerDetailPage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const entry = await createLocalContentRepository(await getApplicationDatabase()).getBySlug("marketer", slug);
  if (!entry) notFound();
  return <LocalContentDetail backHref="/marketers" backLabel="Back to marketers" entry={entry} />;
}
