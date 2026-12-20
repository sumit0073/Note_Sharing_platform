# Security Policy

StudySphere is an academic resource sharing platform. Protecting accounts, student information, private documents, and the integrity of shared resources is a priority.

## Supported versions

Security reports are welcome for the current default branch and the current production deployment at https://www.studysphere.space. Older commits and development branches are not guaranteed to receive security fixes. StudySphere is under active development and does not currently promise a fixed support lifecycle.

## Reporting a vulnerability

Please report suspected vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/sumit0073/Note_Sharing_platform/security/advisories/new), if enabled.

If private reporting is unavailable, contact the [maintainer](https://github.com/sumit0073) through a privately accessible contact method listed on their profile, if available. Do not post vulnerability details in public issues, pull requests, or discussions. If no private contact method is available, open a generic issue requesting a private reporting channel without including sensitive details.

Include:

- A concise description and the affected feature, version, or commit.
- Reproduction steps using accounts and data you control.
- Expected and actual behavior, potential impact, and prerequisites.
- Sanitized screenshots or logs, if useful.
- Suggested mitigation, if known, and a preferred contact method.

Never include passwords, authentication tokens, database credentials, private student records, or unnecessary personal information.

## Scope

Relevant security issues include:

- Authentication, session management, account recovery, and account takeover.
- Authorization failures and privilege escalation across student, teacher, and administrative roles.
- Unauthorized access to documents, personal information, or administrative functions.
- Injection, cross-site scripting, request forgery, and unsafe file handling.
- Exposure of credentials, sensitive configuration, or private storage objects.
- Dependency vulnerabilities with a demonstrable impact on StudySphere.

General feature requests, ordinary UI bugs, and spam reports without a security impact belong in the issue tracker.

## Responsible research

Prefer a local development instance with synthetic data. Any production testing must be limited to non-disruptive actions involving accounts and resources you own or have explicit permission to test.

Do not:

- Access, modify, download, or disclose other users' data.
- Perform denial-of-service, high-volume scanning, brute force, or destructive testing.
- Use social engineering, phishing, or credential stuffing.
- Establish persistence or attempt to move into unrelated systems.
- Test third-party infrastructure without its owner's authorization.

Stop testing immediately if you encounter another user's private data or risk disrupting service. Report the issue privately with the minimum evidence necessary. This policy does not grant authorization to test third-party services or override applicable laws or provider terms.

## Response and coordinated disclosure

The maintainer aims to acknowledge reports within seven calendar days, subject to availability. This is a best-effort target, not a guaranteed service-level agreement.

Reports will be assessed for reproducibility, impact, and urgency. The maintainer will aim to communicate findings, coordinate remediation, and agree on a reasonable disclosure timeline with the reporter. Critical issues may require temporary restrictions or emergency fixes.

Please allow a reasonable opportunity to investigate and remediate before publishing technical details. Reporter credit may be included with consent. No monetary bounty is promised.

## Security practices for contributors

- Keep secrets in environment variables or approved secret stores; never commit them.
- Use separate development and production credentials and databases.
- Enforce authentication and authorization on the server, not only in the UI.
- Validate untrusted input and uploaded files; preserve file access controls.
- Avoid exposing sensitive information in logs, error messages, or client bundles.
- Review dependency changes and security advisories.
- Include security regression tests for relevant fixes.
- Never run destructive database seed commands against production.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development and testing guidance.

## Data protection

Use synthetic fixtures when reproducing issues. Do not attach real academic documents or student records to public reports. If a report involves accidental exposure, minimize further access and coordinate privately with the maintainer.

This policy describes intended reporting and maintenance practices; it is not a guarantee that StudySphere is free from vulnerabilities or a substitute for a privacy policy.

## Security updates

Security fixes may be documented through commits, releases, or [GitHub security advisories](https://github.com/sumit0073/Note_Sharing_platform/security/advisories), as appropriate. Avoid publishing exploit details before affected users have had a reasonable opportunity to protect themselves.
