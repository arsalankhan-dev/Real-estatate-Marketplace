import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{ params: Promise<{ city: string }> }>;

export const metadata = {
  title: "City guide — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CityGuidePage({ params }: Props) {
  const { city } = await params;
  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const [entry, cities] = await Promise.all([
    repository.getBySlug("location", city),
    repository.listLocationCities(),
  ]);

  if (!entry || !cities.some((cityEntry) => cityEntry.slug === city)) {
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
