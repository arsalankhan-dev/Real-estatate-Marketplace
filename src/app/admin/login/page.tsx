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

function SignInWorkspace({
  identityRequired,
  description,
}: Readonly<{
  identityRequired: boolean;
  description: string;
}>) {
  return (
    <AdminShell>
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col justify-between gap-12 bg-accent p-6 text-accent-contrast sm:p-9 lg:p-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-contrast/75">
              Private workspace
            </p>
            <h2 className="display-heading mt-5 max-w-[12ch] text-3xl leading-tight sm:text-4xl">
              Property management, kept considered.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-accent-contrast/80">
              Update owner-provided listings and their approval status from one
              private workspace.
            </p>
          </div>
          <p className="text-xs font-medium tracking-wide text-accent-contrast/70">
            Administrator access only
          </p>
        </section>
        <section className="p-6 sm:p-9 lg:p-12">
          <p className="eyebrow">Administrator access</p>
          <h1 className="display-heading mt-3 text-4xl leading-tight text-foreground sm:text-5xl">
            Sign in
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-secondary">
            {description}
          </p>
          <div className="mt-7">
            <AdminLoginForm identityRequired={identityRequired} />
          </div>
          <Link
            className="mt-6 inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline"
            href="/"
          >
            Return to the marketplace
          </Link>
        </section>
      </div>
    </AdminShell>
  );
}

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
      <SignInWorkspace
        description="Use your configured administrator email or username and password."
        identityRequired
      />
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
      <SignInWorkspace
        description="Sign in to manage property records, availability, and approved media."
        identityRequired={false}
      />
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
