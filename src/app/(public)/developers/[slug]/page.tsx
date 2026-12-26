import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await createLocalContentRepository(await getApplicationDatabase()).getBySlug("developer", slug);
  return {
    title: entry ? `${entry.title} — Synthetic local developer` : "Developer not found",
    description: entry
      ? "Synthetic local demonstration entry. It does not represent a real developer or verified organization."
      : "The requested synthetic developer entry was not found.",
    robots: { index: false, follow: false },
  };
}

export default async function DeveloperDetailPage({ params }: Props) {
  const { slug } = await params;
  const entry = await createLocalContentRepository(await getApplicationDatabase()).getBySlug("developer", slug);
  if (!entry) notFound();
  return <LocalContentDetail backHref="/developers" backLabel="Back to developers" entry={entry} />;
}
