import { LocalContentCollection } from "@/components/local-content-page";
import { getApplicationDatabase } from "@/lib/db/application-database";
import { createLocalContentRepository } from "@/lib/db/local-content-repository";

export const metadata = {
  title: "Projects — Synthetic local catalogue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const database = await getApplicationDatabase();
  const repository = createLocalContentRepository(database);
  const result = await repository.list({ family: "project", page: 1, pageSize: 20 });
  return (
    <LocalContentCollection
      baseHref="/projects"
      description="A local synthetic project directory pattern."
      items={result.items}
      title="Projects"
    />
  );
}
