# StudySphere

StudySphere is an open-source academic resource discovery and note-sharing platform for students. It brings community-shared study notes and links to educational resources into a single search experience.

**Live service:** [studysphere.space](https://www.studysphere.space) · **License:** [MIT](./LICENSE) · **Contribute:** [Contribution guide](./CONTRIBUTING.md)

## What you can do

- Discover study notes by subject, tags and search.
- Share your own notes, preview PDFs and download available files.
- Save bookmarks, rate resources and report inappropriate or incorrect content.
- Find educational links from external sources (the platform links to the original source rather than rehosting those external files).
- Moderate notes and user reports through role-based administration.

## Technology

Next.js App Router, React, TypeScript, Tailwind CSS, Auth.js, Prisma, PostgreSQL, Vercel Blob, Resend, Cloudflare Turnstile and Vitest. The application source, lockfile and migrations live in [`studysphere/`](./studysphere/).

## Run locally

Requirements: Git, Node.js 22 or 24, npm and a dedicated **disposable** PostgreSQL database. Your development database must not be connected to the live service.

```bash
git clone https://github.com/sumit0073/Note_Sharing_platform.git
cd Note_Sharing_platform/studysphere
npm ci
cp .env.example .env
```

On Windows, use `Copy-Item .env.example .env` in PowerShell instead of `cp`.

Edit the local `.env` before running any database command:

- Set `DATABASE_URL` and `DIRECT_URL` to the **same isolated development database** (use a pooled URL for application traffic and a direct URL for migrations if using Neon).
- Generate a unique local `AUTH_SECRET` (for example, `openssl rand -base64 32`). Never commit it.
- Set `AUTH_URL=http://localhost:3000` for local development.
- Use local file storage; leave production Blob credentials and email API credentials unset. For local authentication tests, use Cloudflare's documented test keys in [`.env.example`](./studysphere/.env.example).
- Do not use a production account, API key, token or database connection.

```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The local database starts empty.

**Optional demo data:** The seed command deletes existing records before creating sample data. Run it only against a newly created or explicitly disposable local database, following the [app setup guide](./studysphere/README.md). Never seed a shared or production database.

## Development checks

Run these commands from `studysphere/` before opening a pull request:

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

Use the isolated development environment for all four checks. For further configuration and deployment details, see the [app README](./studysphere/README.md) and [deployment guide](./studysphere/docs/VERCEL_MIGRATION.md). Deployment and database migrations for a live site are maintainer-only operations.

## Contributing and security

Bug reports, documentation improvements, tests and feature proposals are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the development workflow and [SECURITY.md](./SECURITY.md) for responsible vulnerability reporting. Do not include real student data in issues, pull requests, logs or test fixtures.

The MIT license applies to the repository's software; it does not grant rights to third-party course materials or uploaded content. Share only materials you own or are permitted to distribute.
