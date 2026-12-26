import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const repository = createLocalContentRepository(await getApplicationDatabase());
  const entry = await repository.getBySlug("project", slug);
  return entry
    ? { title: `${entry.title} — Synthetic local project`, robots: { index: false, follow: false } }
    : { title: "Project not found", robots: { index: false, follow: false } };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const repository = createLocalContentRepository(await getApplicationDatabase());
  const entry = await repository.getBySlug("project", slug);
  if (!entry) notFound();
  return <LocalContentDetail backHref="/projects" backLabel="Back to projects" entry={entry} />;
}
