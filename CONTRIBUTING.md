# Contributing to StudySphere

Thank you for helping make academic resources easier to discover, share, and evaluate. Contributions from students, educators, developers, and first-time open-source contributors are welcome.

## Ways to contribute

- Report reproducible bugs and accessibility problems.
- Improve documentation, installation instructions, and translations.
- Add tests or improve reliability, performance, and usability.
- Propose features that support learning, resource discovery, and responsible sharing.

## Before starting

Search [existing issues](https://github.com/sumit0073/Note_Sharing_platform/issues) and [pull requests](https://github.com/sumit0073/Note_Sharing_platform/pulls) to avoid duplicate work. Discuss substantial features, architectural changes, database migrations, and new dependencies in an issue before implementing them.

For bug reports, include expected and actual behavior, reproduction steps, browser or environment details, and sanitized logs or screenshots. Never include credentials, private notes, or personal information. Do not disclose sensitive vulnerabilities publicly; use GitHub private vulnerability reporting if available.

## Development setup

Fork the repository and clone your fork. Replace YOUR_USERNAME with your GitHub username.

```bash
git clone https://github.com/YOUR_USERNAME/Note_Sharing_platform.git
cd Note_Sharing_platform
git remote add upstream https://github.com/sumit0073/Note_Sharing_platform.git
git switch -c fix/short-description
cd studysphere
npm ci
```

Use a supported Node.js LTS version compatible with Next.js (at least 20.9), npm, and a dedicated development PostgreSQL database.

Copy `.env.example` to `.env` and configure development-only credentials, including `DATABASE_URL` and `DIRECT_URL`. Consult the [application README](./studysphere/README.md) for authentication, storage, and optional services.

```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000.

**Database safety:** The optional seed command deletes existing rows before inserting demo data. Run it only on a disposable development database. Never use production credentials, real student records, or private documents for testing.

## Development standards

- Follow existing TypeScript, React, Next.js, Tailwind CSS, and Prisma conventions.
- Keep changes focused; avoid unrelated refactors and unnecessary dependencies.
- Validate untrusted inputs on the server and enforce authorization at protected operations.
- Preserve role boundaries, document privacy, and accessibility.
- Include migration files for schema changes and describe compatibility and data-loss risks.
- Use synthetic fixtures and do not commit environment files, secrets, or copyrighted materials without permission.
- Update relevant documentation and tests when behavior changes.

## Testing

Run the following from the `studysphere/` directory before submitting a pull request:

```bash
npm run lint
npm test
npm run build
```

Add regression tests for bug fixes where practical. Test affected workflows manually, including relevant mobile and desktop layouts, roles, and error states. Report any checks that could not be run and why.

## Pull request workflow

1. Commit focused changes using descriptive messages, such as `fix: handle empty search results` or `docs: clarify local setup`.
2. Push your branch to your fork and open a pull request targeting the upstream main branch.
3. Explain the problem, solution, testing performed, and any migration or configuration requirements.
4. Link the relevant issue and include sanitized screenshots for visible UI changes.
5. Respond constructively to review feedback and update the same pull request.

Maintainers may request changes or decline proposals that conflict with project goals, security, privacy, or maintainability. Submission does not guarantee acceptance.

## Community and licensing

Treat contributors respectfully, provide constructive feedback, and avoid harassment or discrimination. By submitting a contribution, you confirm that you have the right to submit it and agree to license it under the project's [MIT License](./LICENSE).

For general questions, use the repository's issue tracker. Keep security reports and sensitive personal information out of public discussions.
