"use client";

import { RouteError } from "@/components/route-error";

export default function PropertiesError({
  error,
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-1 items-start px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <RouteError error={error} reset={reset} />
    </main>
  );
}
