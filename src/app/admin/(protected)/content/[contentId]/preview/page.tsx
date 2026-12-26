import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FocusHeading } from "../../content-list";
import {
  getLocalContentAction,
  listLocalContentAction,
  listLocalContentMediaAction,
} from "../../actions";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Local content preview",
  robots: { index: false, follow: false },
};

const relationLabels: Record<string, string> = {
  related: "Related to",
  parent: "Parent of",
  located_in: "Located in",
  authored_by: "Authored by",
  associated_with: "Associated with",
};

export default async function LocalContentPreviewPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ contentId: string }>;
  searchParams: Promise<{ from?: string }>;
}>) {
  const authState = await getAdminAuthState();
  if (
    authState.status !== "authenticated" ||
    !hasAdminCapability(authState.principal, "content:read")
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <StatePanel
          headingLevel="h1"
          title="Content preview is not authorized"
          tone="forbidden"
        >
          The content:read capability is required. No preview content was returned.
        </StatePanel>
      </div>
    );
  }

  const { contentId } = await params;
  const result = await getLocalContentAction(contentId);
  if (!result.success) {
    if (result.error === "not-found" || result.error === "invalid-input") {
      notFound();
    }
    return (
      <div className="mx-auto w-full max-w-4xl">
        <StatePanel
          headingLevel="h1"
          title="Preview could not be loaded"
          tone="error"
        >
          The local preview is unavailable. Retry or return to the content workspace.
        </StatePanel>
      </div>
    );
  }

  const entry = result.entry;
  if (
    entry.publicationState !== "published" ||
    entry.visibilityState !== "public"
  ) {
    notFound();
  }

  const { from } = await searchParams;
  const canWrite = hasAdminCapability(authState.principal, "content:write");
  const returnHref =
    from === "collection"
      ? "/admin/content"
      : canWrite
        ? `/admin/content/${encodeURIComponent(entry.publicId)}/edit`
        : "/admin/content";
  const returnLabel =
    from === "collection"
      ? "Return to content"
      : canWrite
        ? "Return to editor"
        : "Return to content";

  const [relationResult, mediaResult] = await Promise.all([
    listLocalContentAction(),
    listLocalContentMediaAction(contentId),
  ]);
  const relationEntries = relationResult.success
    ? new Map(relationResult.entries.map((related) => [related.publicId, related]))
    : null;
  return (
    <article className="admin-content-boundary mx-auto w-full max-w-4xl">
      <Link
        className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-accent underline-offset-4 hover:underline"
        href={returnHref}
      >
        {returnLabel}
      </Link>
      <p className="mt-5 inline-flex rounded-full border border-warning px-3 py-1 text-sm font-semibold text-warning">
        Local preview — not indexable
      </p>
      <p className="mt-3 text-sm font-semibold uppercase tracking-[0.12em] text-accent">
        Owner-supplied · {entry.family} · {entry.publicationState} · {entry.visibilityState}
      </p>
      <FocusHeading
        className="mt-2 break-words text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        id={`content-preview-heading-${entry.publicId}`}
      >
        {entry.title}
      </FocusHeading>
      <p className="mt-4 text-lg text-secondary">{entry.summary}</p>
      <div className="mt-7 whitespace-pre-wrap break-words text-foreground">
        {entry.body}
      </div>

      {entry.relations.length > 0 ? (
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="text-xl font-semibold">Related entries</h2>
          {relationEntries ? (
            <ul className="mt-3 grid gap-2">
              {entry.relations.map((relation) => {
                const target = relationEntries.get(relation.targetPublicId);
                return target ? (
                  <li key={`${relation.relationship}-${target.publicId}`}>
                    <span className="text-sm text-secondary">
                      {relationLabels[relation.relationship] ?? "Related"}
                    </span>{" "}
                    <span className="font-medium">{target.title}</span>
                    <span className="text-sm text-muted">
                      {" "}· {target.family}
                    </span>
                  </li>
                ) : null;
              })}
            </ul>
          ) : (
            <p className="mt-2 text-danger" role="alert">
              Related entries could not be resolved. No private target identifiers are shown.
            </p>
          )}
        </section>
      ) : null}

      <section className="mt-8 border-t border-border pt-6">
        <h2 className="text-xl font-semibold">Local content images</h2>
        {!mediaResult.success ? (
          <p className="mt-3 text-danger" role="alert">
            The local image inventory could not be loaded. No empty-media state is shown.
          </p>
        ) : mediaResult.media.length === 0 ? (
          <p className="mt-3 text-secondary">No eligible local images are attached.</p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {mediaResult.media.map((image) => (
              <li className="grid gap-2 rounded-xl border border-border p-3" key={image.mediaPublicId}>
                <Image
                  alt=""
                  className="max-h-96 w-full rounded-lg object-contain"
                  height={image.heightPx}
                  src={`/admin/content/media/${encodeURIComponent(image.mediaPublicId)}`}
                  unoptimized
                  width={image.widthPx}
                />
                <p className="text-xs text-secondary">
                  {image.mimeType} · {image.widthPx} × {image.heightPx} · {image.byteSize} bytes
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
