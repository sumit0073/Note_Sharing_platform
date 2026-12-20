import Link from "next/link";
const sections = [
  [
    "Community guidelines",
    [
      "Treat other students, teachers and moderators respectfully. No harassment, impersonation, spam or discrimination.",
      "Provide constructive, evidence-based academic feedback. Do not manipulate ratings, votes or bookmarks.",
      "Protect personal information. Report misconduct through StudySphere support.",
    ],
  ],
  [
    "Document submission guidelines",
    [
      "Share only educational material you own or have permission to distribute. Do not upload copyrighted material without authorization.",
      "Use accurate titles, subjects, semesters and descriptions. Ensure files are readable, relevant and free from malicious content and private information.",
      "Do not knowingly submit misleading information or duplicates without a meaningful improvement. Verification is a human review, not a guarantee of accuracy.",
    ],
  ],
  [
    "Moderation guidelines",
    [
      "Review content consistently and impartially. Recuse yourself from reviewing your own submissions or conflicts of interest.",
      "Document the reason for rejection, request correction when appropriate and protect confidential information.",
      "Do not abuse privileged access. Escalate serious or repeated violations to an administrator.",
    ],
  ],
  [
    "Reporting and appeals",
    [
      "Report inaccurate or inappropriate content through the document report function. Use Review mode for page-specific academic corrections.",
      "If you disagree with a moderation decision, contact support with the document or suggestion ID and a clear explanation.",
    ],
  ],
  [
    "Privacy and terms",
    [
      "Draft policy summary: StudySphere uses your account information, uploads and activity to operate the service. Verification details and applications are restricted to authorized reviewers.",
      "Full privacy policy and terms of service require separate review before final publication. Do not submit sensitive identity documents or information about other people.",
    ],
  ],
];
export default function Page() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-serif text-4xl">StudySphere guidelines</h1>
      <p className="mt-2 text-muted">
        Community and academic content standards
      </p>
      <div className="mt-6 space-y-3">
        {sections.map(([title, entries]) => (
          <details
            key={String(title)}
            className="rounded-2xl border bg-paper p-5"
          >
            <summary className="cursor-pointer font-serif text-xl">
              {String(title)}
            </summary>
            <ul className="mt-3 list-disc space-y-2 pl-6">
              {(entries as string[]).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <Link
        href="/support"
        className="mt-5 inline-block rounded-full bg-forest px-4 py-2 text-white"
      >
        Contact support
      </Link>
    </section>
  );
}
