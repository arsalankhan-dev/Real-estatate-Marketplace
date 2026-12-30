# Real Estate Marketplace

A Next.js marketplace project for Pakistan. The app uses SQLite locally and can connect to a remote Turso/libSQL database. It is set up for Vercel's Next.js runtime; no deployment or domain changes have been made.

## Getting started

Requirements: Node.js 24 and npm 11.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, copy the example with:

```powershell
Copy-Item .env.example .env.local
```

The app creates a local database at `.local/dev.db` and applies the checked-in migrations when it starts. Generate a password hash with `npm run admin:hash-password` and copy its output to `.env.local` as `ADMIN_PASSWORD_HASH`. Locally, that enables password-only Admin sign-in. Production additionally requires `ADMIN_EMAIL` or `ADMIN_USERNAME`. The generated hash uses a dotenv-safe format, so copy it as printed.

## Admin sign-in

Production Admin accepts the configured `ADMIN_EMAIL` or `ADMIN_USERNAME` and a password verified against `ADMIN_PASSWORD_HASH`. Generate the hash with `npm run admin:hash-password`, then set the identity and hash as environment variables in the deployment project. The plain password is never stored in the repository. If a previous hash was generated in the dollar-separated format, generate a new hash and update the deployment variable before redeploying. Login attempts are limited to five per 15 minutes per Admin account and client IP; apply all database migrations before deploying this change.

## Turso

Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `.env.local` for local development against a remote database, or add them as encrypted environment variables in the Vercel project. Keep the token private; do not commit it.

Apply migrations explicitly before using a remote database:

```sh
npm run db:migrate:turso
```

This command loads `.env.local`. The deployed app does not run migrations automatically. The regular `npm run db:migrate` command uses the local database configuration.

## Vercel and domain

Vercel supports this project's Next.js version and Node.js 24 runtime. Import the repository into Vercel, use the default Next.js build settings, and configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for the intended environment. Vercel will provide the DNS records when a custom domain is added; enter those records with the domain registrar. No account setup, purchase, deployment, or DNS change is included here.

This is deployment groundwork, not production launch approval. Image storage is still local-only, and no production content or property data has been supplied. Do not use the Vercel Hobby plan for this commercial project.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build locally |
| `npm run lint` | Check code style |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm run db:generate` | Generate a migration from the Drizzle schema |
| `npm run db:migrate` | Apply migrations to the local database |
| `npm run db:migrate:turso` | Apply migrations to the configured Turso database |
