import { notFound } from "next/navigation";
import { LocalContentDetail } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

type Props = Readonly<{
  params: Promise<{ city: string; society: string }>;
}>;

export const metadata = {
  title: "Society — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function SocietyPage({ params }: Props) {
  const { city, society } = await params;
  const repository = createLocalContentRepository(
    await getApplicationDatabase(),
  );
  const [cityEntry, entry] = await Promise.all([
    repository.getBySlug("location", city),
    repository.getBySlug("location", society),
  ]);

  if (!cityEntry || !entry) notFound();
  if (!(await repository.isLocationChild(city, society, "society"))) notFound();

  return (
    <LocalContentDetail
      backHref={`/cities/${encodeURIComponent(city)}/guide`}
      backLabel="Back to city guide"
      entry={entry}
    />
  );
}
