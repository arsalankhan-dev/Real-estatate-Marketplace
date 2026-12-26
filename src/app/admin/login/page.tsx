import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { StatePanel } from "@/components/state-panel";
import { getAdminAuthState, hasAdminCapability } from "@/lib/auth";
import { isValidAdminPasswordHash } from "@/lib/auth/admin-password";
import { AdminLoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLoginPage() {
  const authState = await getAdminAuthState();
  const localLoginConfigured =
    process.env.NODE_ENV !== "production" &&
    isValidAdminPasswordHash(process.env.ADMIN_PASSWORD_HASH);

  if (localLoginConfigured && authState.status === "denied") {
    return (
      <AdminShell>
        <div className="mx-auto w-full max-w-xl">
          <div className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent">
              Private workspace
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Admin sign-in
            </h1>
            <p className="mt-3 max-w-prose text-secondary">
              Sign in to manage property records, availability, and synthetic
              local image fixtures.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8">
            <AdminLoginForm />
          </div>
        </div>
      </AdminShell>
    );
  }

  if (authState.status === "not-configured") {
    return (
      <AdminShell>
        <StatePanel
          headingLevel="h1"
          title="Local admin sign-in is not configured"
        >
          Create a password hash with{" "}
          <code>npm run admin:hash-password</code> and put it in the ignored{" "}
          <code>.env.local</code> file. This local password flow is disabled in
          production and does not configure an external identity provider.
        </StatePanel>
      </AdminShell>
    );
  }

  if (authState.status === "error") {
    return (
      <AdminShell>
        <StatePanel
          headingLevel="h1"
          title="Local authentication unavailable"
          tone="error"
        >
          The local authentication service could not be reached. Access remains blocked; try again later.
        </StatePanel>
      </AdminShell>
    );
  }

  if (authState.status === "denied") {
    return (
      <AdminShell>
        <StatePanel
          headingLevel="h1"
          title="Sign-in unavailable"
          tone="forbidden"
        >
          Local sign-in is unavailable because authentication is not configured.
        </StatePanel>
      </AdminShell>
    );
  }

  if (!hasAdminCapability(authState.principal, "properties:read")) {
    return (
      <AdminShell>
        <StatePanel headingLevel="h1" title="Access denied" tone="forbidden">
          This administrator is not authorized to view the property workspace.
          No sign-in form is available.
        </StatePanel>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <StatePanel headingLevel="h1" title="Admin session available">
        An authenticated admin session is already available.
        <Link
          className="mt-4 inline-flex min-h-6 items-center py-1 font-semibold text-accent"
          href="/admin"
        >
          Continue to the admin workspace
        </Link>
      </StatePanel>
    </AdminShell>
  );
}
