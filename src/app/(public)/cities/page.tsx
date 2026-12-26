import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = {
  title: "Cities — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CitiesPage() {
  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const cities = await repository.listLocationCities();

  return (
    <LocalContentCollection
      baseHref="/cities"
      description="Synthetic city entries for a local demonstration. No real geography, market facts, or listing data."
      detailHref={(city) => `/cities/${encodeURIComponent(city.slug)}/guide`}
      items={cities}
      title="Cities"
    />
  );
}
