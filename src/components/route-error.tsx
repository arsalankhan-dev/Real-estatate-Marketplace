"use client";

import { useId } from "react";

export function RouteError({
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="w-full rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8"
      role="alert"
    >
      <h1
        className="text-xl font-semibold tracking-tight text-foreground"
        id={headingId}
      >
        This page could not be loaded
      </h1>
      <p className="mt-2 max-w-prose text-secondary">
        The request did not complete. Please try again.
      </p>
      <button
        className="mt-5 min-h-11 rounded-lg bg-accent px-4 py-2 font-semibold text-accent-contrast hover:opacity-90"
        onClick={reset}
        type="button"
      >
        Try again
      </button>
    </section>
  );
}
