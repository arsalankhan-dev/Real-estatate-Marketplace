import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AdminShell } from "@/components/admin-shell";
import { StatePanel } from "@/components/state-panel";
import {
  getAdminAuthState,
  hasAdminCapability,
  isProductionAdminAuthenticationConfigured,
  isLocalAdminAuthenticationConfigured,
} from "@/lib/auth";
import { AdminLoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLoginPage() {
  await connection();
  const authState = await getAdminAuthState();
  const productionLoginConfigured =
    isProductionAdminAuthenticationConfigured();
  const localLoginConfigured = isLocalAdminAuthenticationConfigured();

  if (productionLoginConfigured && authState.status === "denied") {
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
              Sign in with the configured administrator email or username and
              password.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8">
            <AdminLoginForm identityRequired />
          </div>
        </div>
      </AdminShell>
    );
  }

  if (authState.status === "error") {
    return (
      <AdminShell>
        <StatePanel
          headingLevel="h1"
          title="Admin authentication unavailable"
          tone="error"
        >
          The authentication service could not be reached. Admin access remains
          blocked; try again later.
        </StatePanel>
      </AdminShell>
    );
  }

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
          title={
            process.env.NODE_ENV === "production"
              ? "Production admin sign-in is not configured"
              : "Local admin sign-in is not configured"
          }
        >
          {process.env.NODE_ENV === "production" ? (
            <>
              Configure <code>ADMIN_EMAIL</code> or{" "}
              <code>ADMIN_USERNAME</code>, plus a valid{" "}
              <code>ADMIN_PASSWORD_HASH</code>, in the deployment environment.
              Generate the hash with <code>npm run admin:hash-password</code>.
            </>
          ) : (
            <>
              Create a password hash with{" "}
              <code>npm run admin:hash-password</code> and put it in the ignored{" "}
              <code>.env.local</code> file for local-only access.
            </>
          )}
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
          Sign-in is unavailable because authentication is not configured.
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
