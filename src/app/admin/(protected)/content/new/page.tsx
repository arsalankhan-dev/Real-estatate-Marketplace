import type { Metadata } from "next";
import Link from "next/link";
import { ContentForm } from "../content-form";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import { listLocalContentAction } from "../actions";

export const metadata: Metadata = {
  title: "Create content entry",
  robots: { index: false, follow: false },
};

export default async function NewContentPage() {
  const authState = await getAdminAuthState();
  if (
    authState.status !== "authenticated" ||
    !hasAdminCapability(authState.principal, "content:write")
  ) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <StatePanel
          headingLevel="h1"
          title="Content editing is not authorized"
          tone="forbidden"
        >
          The content:write capability is required to create an entry.
        </StatePanel>
      </div>
    );
  }

  const canReadContent = hasAdminCapability(
    authState.principal,
    "content:read",
  );
  const relationResult = canReadContent
    ? await listLocalContentAction()
    : null;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link
        className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-accent underline-offset-4 hover:underline"
        href="/admin/content"
      >
        Back to content
      </Link>
      <header className="mt-3">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
          Owner-supplied content
        </p>
        <h1
          className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          id="content-form-heading"
          tabIndex={-1}
        >
          Create entry
        </h1>
        <p className="mt-2 max-w-prose text-secondary">
          New entries are saved as private Drafts. Use only owner-supplied content
          that you are authorized to manage.
        </p>
      </header>
      {canReadContent && relationResult && !relationResult.success ? (
        <p className="mt-5 rounded-xl border border-danger p-4 text-danger" role="alert">
          Relationship targets could not be loaded. You can retry from the content list or save without relations.
        </p>
      ) : null}
      <div className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8">
        <ContentForm
          canReadContent={canReadContent}
          canWriteMedia={hasAdminCapability(
            authState.principal,
            "content:media:write",
          )}
          relationOptions={
            relationResult?.success ? relationResult.entries : []
          }
        />
      </div>
    </div>
  );
}
