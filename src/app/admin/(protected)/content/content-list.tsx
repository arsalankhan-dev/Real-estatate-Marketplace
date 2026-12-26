"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { transitionLocalContentAction } from "./actions";
import type { LocalContentAdminEntry } from "@/modules/local-content/contracts";
import type { LocalContentLifecycleOperation } from "@/modules/local-content/lifecycle";

const familyLabels: Record<LocalContentAdminEntry["family"], string> = {
  project: "Project",
  developer: "Developer",
  agent: "Agent",
  agency: "Agency",
  location: "Location",
  editorial: "Editorial",
  author: "Author",
  information: "Information",
};

const operationLabels: Record<LocalContentLifecycleOperation, string> = {
  publish: "Publish",
  unpublish: "Unpublish",
  archive: "Archive",
  restore: "Restore",
};

function operationExplanation(
  operation: LocalContentLifecycleOperation,
): string {
  switch (operation) {
    case "publish":
      return "This changes the local lifecycle state to Published. It does not make the entry indexable or publish it on the internet.";
    case "unpublish":
      return "This changes the entry to Unpublished and private in the local workspace.";
    case "archive":
      return "This changes the entry to Archived and private. The record is retained; this is not deletion.";
    case "restore":
      return "This restores the entry as a Draft and keeps it private.";
  }
}

function transitionFailureMessage(error: string): string {
  if (error === "invalid-transition") {
    return "The entry state changed or this operation is no longer available. Refresh the list and try again.";
  }
  if (error === "not-found") {
    return "The entry is no longer available in this workspace.";
  }
  if (error === "unauthorized") {
    return "The content:write capability is required for this operation.";
  }
  if (error === "audit-unavailable") {
    return "The operation was not accepted because its audit record could not be written.";
  }
  return "The lifecycle update could not be confirmed. Refresh the list before retrying.";
}

function actionMessage(
  operation: LocalContentLifecycleOperation,
): string {
  switch (operation) {
    case "publish":
      return "The entry is Published in the local workspace. It remains non-indexable.";
    case "unpublish":
      return "The entry is Unpublished and private.";
    case "archive":
      return "The entry is Archived and private. Its record was retained.";
    case "restore":
      return "The entry was restored as a private Draft.";
  }
}

function LifecycleControl({
  entry,
}: Readonly<{ entry: LocalContentAdminEntry }>) {
  const router = useRouter();
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [operation, setOperation] =
    useState<LocalContentLifecycleOperation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (operation && !dialog.open) dialog.showModal();
    if (!operation && dialog.open) dialog.close();
  }, [operation]);

  const closeDialog = () => {
    setOperation(null);
    setError(null);
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) {
        triggerRef.current.focus();
      } else {
        document.getElementById("content-collection-heading")?.focus();
      }
    });
  };

  const reconcileMutation = () => {
    setOperation(null);
    setError(null);
    requestAnimationFrame(() => {
      document.getElementById("content-collection-heading")?.focus();
    });
  };

  const availableOperations: LocalContentLifecycleOperation[] =
    entry.publicationState === "archived"
      ? ["restore"]
      : entry.publicationState === "published"
        ? ["unpublish", "archive"]
        : ["publish", "archive"];

  function confirmOperation(
    selected: LocalContentLifecycleOperation,
    trigger: HTMLButtonElement,
  ) {
    triggerRef.current = trigger;
    setError(null);
    setNotice(null);
    setOperation(selected);
  }

  function runOperation() {
    if (!operation) return;
    startTransition(async () => {
      try {
        const result = await transitionLocalContentAction(
          entry.publicId,
          operation,
        );
        if (!result.success) {
          setError(transitionFailureMessage(result.error));
          return;
        }
        setNotice(actionMessage(operation));
        reconcileMutation();
        router.refresh();
      } catch {
        setError("The operation did not return a confirmed result. Refresh before retrying.");
      }
    });
  }

  return (
    <div className="grid justify-items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {availableOperations.map((available) => (
          <button
            aria-label={`${operationLabels[available]} ${entry.title}`}
            className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${
              available === "archive"
                ? "border-danger text-danger"
                : "border-border"
            }`}
            key={available}
            onClick={(event) =>
              confirmOperation(available, event.currentTarget)
            }
            type="button"
          >
            {operationLabels[available]}
          </button>
        ))}
      </div>
      {notice ? (
        <p className="text-sm text-secondary" role="status">
          {notice}
        </p>
      ) : null}
      <dialog
        aria-describedby={`${dialogId}-description`}
        aria-labelledby={`${dialogId}-title`}
        className="m-auto w-[min(92vw,32rem)] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/50"
        onCancel={(event) => {
          event.preventDefault();
        }}
        ref={dialogRef}
      >
        {operation ? (
          <div className="p-5 sm:p-7">
            <h2 className="text-xl font-semibold" id={`${dialogId}-title`}>
              Confirm {operationLabels[operation].toLowerCase()}
            </h2>
            <p
              className="mt-3 text-secondary"
              id={`${dialogId}-description`}
            >
              {operationExplanation(operation)}
            </p>
            {error ? (
              <p className="mt-4 text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                className="min-h-11 rounded-lg border border-border px-4 font-semibold"
                disabled={pending}
                onClick={closeDialog}
                type="button"
              >
                Cancel
              </button>
              <button
                className="min-h-11 rounded-lg bg-accent px-4 font-semibold text-accent-contrast disabled:opacity-60"
                disabled={pending}
                onClick={runOperation}
                type="button"
              >
                {pending ? "Updating…" : `Confirm ${operationLabels[operation].toLowerCase()}`}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

export function ContentList({
  entries,
  canWrite,
}: Readonly<{
  entries: readonly LocalContentAdminEntry[];
  canWrite: boolean;
}>) {
  return (
    <ul className="admin-content-boundary grid gap-3">
      {entries.map((entry) => (
        <li
          className="grid min-w-0 gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:p-5"
          key={entry.publicId}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="break-words text-lg font-semibold">
                {entry.title}
              </h3>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium">
                Owner-supplied
              </span>
            </div>
            <p className="mt-1 break-all text-sm text-secondary">
              {familyLabels[entry.family]} · {entry.slug}
            </p>
            <p className="mt-1 text-sm text-muted">
              {entry.publicationState} · {entry.visibilityState} · Local preview is not indexable
            </p>
          </div>
          <div className="grid justify-items-start gap-3 sm:justify-items-end">
            <div className="flex flex-wrap gap-2">
              {entry.publicationState === "published" &&
              entry.visibilityState === "public" ? (
                <PreviewLink
                  className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-semibold no-underline"
                  href={`/admin/content/${encodeURIComponent(entry.publicId)}/preview`}
                  targetId={`content-preview-${entry.publicId}`}
                  id={`content-preview-${entry.publicId}`}
                  origin="collection"
                >
                  Preview
                </PreviewLink>
              ) : null}
              {canWrite && entry.publicationState !== "archived" ? (
                <Link
                  className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-semibold no-underline"
                  href={`/admin/content/${encodeURIComponent(entry.publicId)}/edit`}
                >
                  Edit
                </Link>
              ) : null}
            </div>
            {canWrite ? <LifecycleControl entry={entry} /> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PreviewLink({
  children,
  className,
  href,
  id,
  targetId,
  beforeNavigate,
  origin,
}: Readonly<{
  children: React.ReactNode;
  className: string;
  href: string;
  id: string;
  targetId: string;
  beforeNavigate?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  origin: "collection" | "editor";
}>) {
  const previewHref = `${href}?from=${origin}`;
  return (
    <Link
      className={className}
      href={previewHref}
      id={id}
      onClick={(event) => {
        beforeNavigate?.(event);
        if (event.defaultPrevented) return;
        try {
          sessionStorage.setItem(
            "admin-content-preview-focus",
            JSON.stringify({ targetId, origin }),
          );
        } catch {
          // Navigation remains available when session storage is blocked.
        }
      }}
    >
      {children}
    </Link>
  );
}

export function FocusReturn({
  fallbackId,
}: Readonly<{ fallbackId: string }>) {
  useEffect(() => {
    let targetId: string | null = null;
    try {
      const stored = sessionStorage.getItem("admin-content-preview-focus");
      sessionStorage.removeItem("admin-content-preview-focus");
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { targetId?: unknown };
          targetId =
            typeof parsed.targetId === "string" ? parsed.targetId : null;
        } catch {
          targetId = stored;
        }
      }
    } catch {
      targetId = null;
    }
    const target =
      (targetId ? document.getElementById(targetId) : null) ??
      document.getElementById(fallbackId);
    target?.focus();
  }, [fallbackId]);

  return null;
}

export const ContentLifecycleControl = LifecycleControl;

export function FocusHeading({
  children,
  className,
  id,
}: Readonly<{
  children: React.ReactNode;
  className: string;
  id: string;
}>) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <h1 className={className} id={id} ref={headingRef} tabIndex={-1}>
      {children}
    </h1>
  );
}

