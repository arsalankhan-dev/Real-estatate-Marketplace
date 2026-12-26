"use client";

import { useFormStatus } from "react-dom";

export function PendingSubmitButton({
  children,
  pendingLabel,
  className,
}: Readonly<{
  children: React.ReactNode;
  pendingLabel: string;
  className: string;
}>) {
  const { pending } = useFormStatus();

  return (
    <>
      <button
        aria-busy={pending}
        className={className}
        disabled={pending}
        type="submit"
      >
        {pending ? pendingLabel : children}
      </button>
      {pending ? (
        <span className="sr-only" role="status">
          {pendingLabel}
        </span>
      ) : null}
    </>
  );
}
