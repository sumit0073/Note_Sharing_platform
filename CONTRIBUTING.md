# Contributing to StudySphere

Thank you for helping improve StudySphere. Contributions can include documentation, accessibility, bug fixes, tests, and features that make academic resources easier to discover and share.

## Before you start

- Search [existing issues](https://github.com/sumit0073/Note_Sharing_platform/issues) and [pull requests](https://github.com/sumit0073/Note_Sharing_platform/pulls) for similar work.
- For substantial changes, open an issue describing the problem, proposed approach, and trade-offs before writing a large pull request.
- If you discover a security vulnerability, follow [SECURITY.md](./SECURITY.md) instead of posting exploit details in a public issue.

## Development workflow

1. Fork the repository or create a short-lived branch if you have write access.
2. Follow the [local setup instructions](./README.md#run-locally) using your own isolated, disposable PostgreSQL database.
3. Make a focused change. Add or update automated tests when behavior changes.
4. From `studysphere/`, run `npm run lint`, `npm test`, `npx tsc --noEmit`, and `npm run build`.
5. Review the diff for credentials, private records, generated artifacts, or unrelated changes.
6. Open a pull request against `main`. Describe the problem, solution, test results, and any database or configuration implications. Link a relevant issue when available.

Use the committed npm lockfile and keep dependency changes focused. Follow existing TypeScript and React patterns. Database changes should include Prisma migrations as appropriate; test them on disposable data before asking a maintainer to deploy them.

## Safe development

- Never connect a local environment or preview deployment to the live database or file store.
- Never run the demo seed against shared or real user data.
- Use synthetic names, emails, notes, and credentials in tests.
- Keep `.env` files, tokens, database dumps, and actual student uploads out of Git.
- Treat authorization, file uploads, email verification, password reset, and moderation as security-sensitive. Test both permitted and rejected requests.

## Review expectations

Maintainers review changes for correctness, reliability, security, accessibility, and consistency with the project's purpose. Be constructive and explain your decisions; a review may request further testing or revisions.

A pull request is not approval to perform a production deployment or migrate a live database. Maintainers should review migrations, backup/rollback options and staging results separately.

Contributions you submit to this repository are governed by the [MIT License](./LICENSE). Only submit work you have the right to contribute.
