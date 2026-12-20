# StudySphere

**Search. Share. Study.**

StudySphere is an open-source academic resource discovery and note-sharing platform designed to help students find, organize, and share learning materials. It brings community-contributed notes and educational resources from the open web into a unified search experience.

[Live website](https://www.studysphere.space) · [Report an issue](https://github.com/sumit0073/Note_Sharing_platform/issues) · [Developer documentation](./studysphere/README.md) · [MIT License](./LICENSE)

## Why StudySphere?

Academic resources are often scattered across websites, messaging groups, and personal folders. StudySphere aims to make useful learning materials easier to discover and evaluate while giving students a place to contribute their own notes.

External search results link to their original sources rather than re-hosting third-party files.

## Features

- **Resource discovery:** unified search across community notes and external educational sources, with filters and relevance ranking.
- **Document sharing:** upload, preview, download, and organize notes using subjects and tags.
- **Personal workspace:** bookmarks, ratings, library, and responsive student and teacher workspace interfaces.
- **Community quality:** document ratings, reporting, and administrative moderation.
- **Account management:** registration, email verification, password reset, and profile settings.
- **Administration:** manage users, documents, reports, subjects, trusted sources, and search analytics.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend and backend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Authentication | Auth.js |
| Database | PostgreSQL (Neon), Prisma |
| File storage | Local storage for development; private Vercel Blob for production |
| Email | Resend |
| Bot protection | Cloudflare Turnstile |
| Testing | Vitest, ESLint, smoke tests |

## Getting started

### Prerequisites

- Node.js 20.9 or later (a supported LTS release is recommended)
- npm and Git
- A dedicated local or development PostgreSQL database

### Local development

```bash
git clone https://github.com/sumit0073/Note_Sharing_platform.git
cd Note_Sharing_platform/studysphere
npm ci
```

Copy [`.env.example`](./studysphere/.env.example) to `.env` and configure the required variables, including `DATABASE_URL` and `DIRECT_URL`, using a development database. Follow the [application documentation](./studysphere/README.md) for authentication, email, storage, and optional services.

```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Important:** The optional database seed deletes existing rows before inserting demo data. Never run it against production or a database containing valuable data. See the application documentation for safe admin creation and demo setup.

### Quality checks

From the `studysphere/` directory:

```bash
npm run lint
npm test
npm run build
```

## Project structure

The Next.js application, Prisma schema, tests, and deployment documentation live in [`studysphere/`](./studysphere/). See the [deployment guide](./studysphere/docs/VERCEL_MIGRATION.md) for production configuration.

## Contributing

Contributions are welcome, including bug reports, accessibility improvements, documentation, tests, and feature proposals.

1. Open an [issue](https://github.com/sumit0073/Note_Sharing_platform/issues) to discuss substantial changes.
2. Fork the repository and create a focused branch.
3. Make your changes and run the relevant quality checks.
4. Submit a pull request explaining the change and how it was tested.

Use development credentials and synthetic test data. Never commit secrets, private documents, or personal information.

## Security and responsible sharing

Do not publish credentials, personal data, or sensitive vulnerability details in public issues. Use GitHub private vulnerability reporting if available.

Only upload materials you own or have permission to share. Respect the rights of authors and the privacy of other users.

## Project status

StudySphere is under active development. Current priorities include improving the learning workspace, document discovery and review, account security, and contributor onboarding. Track development through [issues](https://github.com/sumit0073/Note_Sharing_platform/issues) and [pull requests](https://github.com/sumit0073/Note_Sharing_platform/pulls).

## Maintainer and license

Maintained by [Sumit Kumar](https://github.com/sumit0073).

StudySphere's source code is released under the [MIT License](./LICENSE). Third-party resources and user-uploaded materials remain subject to their respective rights and licenses.
