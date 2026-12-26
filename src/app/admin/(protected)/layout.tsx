import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AdminShell } from "@/components/admin-shell";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await connection();
  const authState = await getAdminAuthState();

  if (authState.status === "not-configured") {
    return (
      <AdminShell>
        <StatePanel headingLevel="h1" title="Admin access is not configured">
          No authentication provider is configured. Sign-in and protected
          administration are unavailable until an approved provider is
          connected.
        </StatePanel>
      </AdminShell>
    );
  }

  if (authState.status === "error") {
    return (
      <AdminShell>
        <StatePanel
          headingLevel="h1"
          title="Admin service unavailable"
          tone="error"
        >
          The authentication service could not be reached. Access is blocked;
          try again later.
        </StatePanel>
      </AdminShell>
    );
  }

  if (authState.status === "denied") {
    return (
      <AdminShell>
        <StatePanel headingLevel="h1" title="Access denied" tone="forbidden">
          This request is not authorized for the admin workspace.
          <Link className="mt-4 inline-flex min-h-6 items-center py-1 font-semibold text-accent" href="/admin/login">
            Go to admin sign-in
          </Link>
        </StatePanel>
      </AdminShell>
    );
  }

  const canReadProperties = hasAdminCapability(
    authState.principal,
    "properties:read",
  );
  const canReadContent = hasAdminCapability(
    authState.principal,
    "content:read",
  );

  if (!canReadProperties && !canReadContent) {
    return (
      <AdminShell>
        <StatePanel headingLevel="h1" title="Access denied" tone="forbidden">
          This administrator is not authorized to view an admin workspace.
        </StatePanel>
      </AdminShell>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
