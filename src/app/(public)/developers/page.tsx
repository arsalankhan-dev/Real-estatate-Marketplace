import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = {
  title: "Developers — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DevelopersPage() {
  const repository = createLocalContentRepository(await getApplicationDatabase());
  const result = await repository.list({ family: "developer", page: 1, pageSize: 20 });
  return (
    <LocalContentCollection
      baseHref="/developers"
      description="A local synthetic developer directory pattern."
      items={result.items}
      title="Developers"
    />
  );
}
