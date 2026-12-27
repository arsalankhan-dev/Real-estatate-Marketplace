"use client";

import { useActionState, useEffect, useRef } from "react";
import { loginAdminAction } from "../actions";
import type { LoginActionState } from "./login-state";

const initialState: LoginActionState = { status: "idle" };

export function AdminLoginForm({
  identityRequired = false,
}: Readonly<{ identityRequired?: boolean }>) {
  const [state, action, pending] = useActionState(
    loginAdminAction,
    initialState,
  );
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.status === "error") {
      passwordRef.current?.focus();
    }
  }, [state.status]);

  if (state.status === "unavailable") {
    return (
      <p className="mt-3 rounded-lg border border-warning p-4 text-warning" role="status">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="grid gap-5">
      {identityRequired && (
        <div className="grid gap-2">
          <label className="font-semibold" htmlFor="admin-identity">
            Admin email or username
          </label>
          <input
            autoComplete="username"
            aria-describedby={state.status === "error" ? "admin-login-error" : undefined}
            aria-invalid={state.status === "error" ? true : undefined}
            className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-4 text-foreground"
            id="admin-identity"
            maxLength={254}
            name="identity"
            placeholder="Email or username"
            required
            type="text"
          />
        </div>
      )}
      <div className="grid gap-2">
        <label className="font-semibold" htmlFor="admin-password">
          Admin password
        </label>
        <input
          autoComplete="current-password"
          aria-describedby={state.status === "error" ? "admin-login-error" : undefined}
          aria-invalid={state.status === "error" ? true : undefined}
          className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-background px-4 text-foreground"
          id="admin-password"
          maxLength={1024}
          name="password"
          required
          ref={passwordRef}
          type="password"
        />
      </div>
      {state.status === "rate-limited" && (
        <p className="text-warning" role="status">
          {state.message ??
            `Too many sign-in attempts. Try again in ${state.retryAfterSeconds ?? 1} seconds.`}
        </p>
      )}
      {state.status === "error" && (
        <p className="text-danger" id="admin-login-error" role="alert">
          {state.message}
        </p>
      )}
      <button
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-accent px-5 py-3 font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
        disabled={pending}
        type="submit"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-sm text-secondary">
        Only the configured administrator can sign in. Registration is
        disabled.
      </p>
    </form>
  );
}
