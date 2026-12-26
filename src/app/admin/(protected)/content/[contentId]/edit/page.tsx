import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentForm } from "../../content-form";
import { ContentLifecycleControl, FocusReturn } from "../../content-list";
import { getLocalContentAction, listLocalContentAction, listLocalContentMediaAction } from "../../actions";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Edit content entry",
  robots: { index: false, follow: false },
};

const saveNotices: Record<string, string> = {
  created: "Draft created. Review the entry and add any approved local media.",
};

export default async function EditContentPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ contentId: string }>;
  searchParams: Promise<{ created?: string }>;
}>) {
  const authState = await getAdminAuthState();
  if (
    authState.status !== "authenticated" ||
    !hasAdminCapability(authState.principal, "content:read") ||
    !hasAdminCapability(authState.principal, "content:write")
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <StatePanel
          headingLevel="h1"
          title="Content editing is not authorized"
          tone="forbidden"
        >
          Both content:read and content:write are required to edit an entry.
        </StatePanel>
      </div>
    );
  }

  const [{ contentId }, query] = await Promise.all([params, searchParams]);
  const result = await getLocalContentAction(contentId);
  if (!result.success) {
    if (result.error === "not-found" || result.error === "invalid-input") {
      notFound();
    }
    return (
      <div className="mx-auto w-full max-w-4xl">
        <StatePanel
          headingLevel="h1"
          title="Content entry could not be loaded"
          tone="error"
        >
          The entry could not be safely loaded. Refresh or return to the content list.
        </StatePanel>
      </div>
    );
  }
  if (result.entry.publicationState === "archived") notFound();

  const [relationResult, mediaResult] = await Promise.all([
    listLocalContentAction(),
    listLocalContentMediaAction(contentId),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <FocusReturn fallbackId="content-editor-heading" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-accent">
            Owner-supplied · {result.entry.family}
          </p>
          <h1
            className="mt-1 break-words text-3xl font-semibold tracking-tight text-foreground"
            id="content-editor-heading"
            tabIndex={-1}
          >
            Edit content entry
          </h1>
          <p className="mt-2 text-secondary">
            Current state: {result.entry.publicationState} · {result.entry.visibilityState}
          </p>
        </div>
        <ContentLifecycleControl entry={result.entry} />
      </div>
      {query.created === "1" ? (
        <p className="mt-5 rounded-lg border border-success p-3 text-secondary" role="status">
          {saveNotices.created}
        </p>
      ) : null}
      {relationResult && !relationResult.success ? (
        <p className="mt-5 rounded-lg border border-danger p-3 text-danger" role="alert">
          Relationship targets could not be loaded. You can retry from the content list or save without changing relations.
        </p>
      ) : null}
      <div className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8">
        <ContentForm
          canReadContent
          canWriteMedia={hasAdminCapability(
            authState.principal,
            "content:media:write",
          )}
          entry={result.entry}
          initialMedia={
            mediaResult.success ? mediaResult.media : null
          }
          initialMediaError={
            mediaResult.success ? null : mediaResult.error
          }
          relationOptions={
            relationResult?.success ? relationResult.entries : []
          }
        />
      </div>
    </div>
  );
}
