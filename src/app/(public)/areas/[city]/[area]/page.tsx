import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{
  params: Promise<{ city: string; area: string }>;
}>;

export const metadata = {
  title: "Area — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AreaDetailPage({ params }: Props) {
  const { city, area } = await params;
  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const [cityEntry, entry] = await Promise.all([
    repository.getBySlug("location", city),
    repository.getBySlug("location", area),
  ]);

  if (!cityEntry || !entry) notFound();
  if (!(await repository.isLocationChild(city, area, "area"))) notFound();

  return (
    <LocalContentDetail
      backHref="/areas"
      backLabel="Back to areas"
      entry={entry}
    />
  );
}
