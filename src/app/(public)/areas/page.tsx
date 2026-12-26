import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = {
  title: "Areas — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AreasPage() {
  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const children = await repository.listLocationChildren("area");
  const citySlugByEntryId = new Map(
    children.map(({ citySlug, entry }) => [entry.publicId, citySlug]),
  );

  return (
    <LocalContentCollection
      baseHref="/areas"
      description="Synthetic area entries for a local demonstration. No real geography, market facts, or listing data."
      detailHref={(area) => {
        const citySlug = citySlugByEntryId.get(area.publicId);
        if (citySlug === undefined) return "/areas";

        return `/areas/${encodeURIComponent(citySlug)}/${encodeURIComponent(area.slug)}`;
      }}
      items={children.map(({ entry }) => entry)}
      title="Areas"
    />
  );
}
