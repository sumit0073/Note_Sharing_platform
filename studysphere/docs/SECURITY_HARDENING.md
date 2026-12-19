# Security hardening: staging and release checklist

This change consolidates the fixes proposed in PRs #12–#25 into one integration branch so that related authorization, transaction, and database updates can be reviewed and tested together. It does not authorize merging or deploying the branch.

## Local verification

From `studysphere/`, use a disposable development database and test-only service configuration:

```sh
npm ci
npx prisma generate
npm test
npm run lint
npx next typegen
npx tsc --noEmit
npm run build
```

Use a separate, disposable PostgreSQL database (including a separate direct URL), private Blob store, test email delivery and CAPTCHA credentials for staging. Do not point preview environments or tests at production data or storage. Do not run the seed script against any existing database.

## Migration considerations

- `20261111000000_session_version`: adds a session version to existing accounts. After deployment, sessions issued by the previous application version will be invalidated. Verify sign-in and password recovery on staging.
- `20261111000000_upload_reservation`: existing notes keep their status, but any in-progress upload reservations must be retried. Verify fresh uploads, successful callback/finalize ordering, and moderation.
- `20261111120000_unique_open_reports`: preserves all report rows, retaining the oldest open report per user and note and marking duplicate open reports rejected. The SQL migration creates a partial unique index; check its presence and the duplicate reconciliation before release.

The migration SQL was exercised on an isolated, PostgreSQL-compatible PGlite database using synthetic records. This checked existing-row preservation, defaults, reconciliation and index enforcement. It does not replace deployment testing against a separate Neon/PostgreSQL instance.

## Before approving the merge

- [ ] Confirm preview/staging credentials are isolated from production.
- [ ] Apply the migrations on a disposable staging PostgreSQL database with `npx prisma migrate deploy`.
- [ ] Smoke-test login, registration, verification, password recovery, uploads and previews, bookmarking, reporting and admin controls.
- [ ] Confirm production backup/recovery is available and schedule a coordinated migration and application release.
- [ ] Inform users they may need to sign in again and restart unfinished uploads after release.
- [ ] Only then approve the merge; close superseded PRs after verifying the integration.

Do not use `prisma migrate reset`, `prisma db push` or `prisma db seed` against production. A code rollback is not a database rollback; do not delete migration history or revert the report reconciliation without considering backups and the current database state.
