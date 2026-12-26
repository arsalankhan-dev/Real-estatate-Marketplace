import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const dynamic = "force-dynamic";

export default async function AgencyDetailPage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const entry = await createLocalContentRepository(await getApplicationDatabase()).getBySlug("agency", slug);
  if (!entry) notFound();
  return <LocalContentDetail backHref="/agencies" backLabel="Back to agencies" entry={entry} />;
}
