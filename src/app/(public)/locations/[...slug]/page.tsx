import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{ params: Promise<{ slug: string[] }> }>;

export const metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function LocationCatchAllPage({ params }: Props) {
  const { slug } = await params;
  if (slug.length !== 1) notFound();
  const citySlug = slug[0];
  if (!citySlug) notFound();

  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const [entry, cities] = await Promise.all([
    repository.getBySlug("location", citySlug),
    repository.listLocationCities(),
  ]);

  if (
    !entry ||
    !cities.some((cityEntry) => cityEntry.slug === citySlug)
  ) {
    notFound();
  }

  return (
    <LocalContentDetail
      backHref="/cities"
      backLabel="Back to cities"
      entry={entry}
    />
  );
}
