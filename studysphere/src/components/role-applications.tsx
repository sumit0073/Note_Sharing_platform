"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@/components/dialog";
type Application = {
  id: string;
  role: string;
  status: string;
  feedback: string | null;
  createdAt: string;
  details: Record<string, string | boolean>;
  user: {
    name: string;
    email: string;
    role: string;
    createdAt: string;
    _count: { notes: number; suggestions: number };
  };
};
export function RoleApplications({
  currentRole,
  review = false,
}: {
  currentRole: string;
  review?: boolean;
}) {
  const [items, setItems] = useState<Application[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    try {
      const r = await fetch(
        "/api/role-applications" + (review ? "?review=1" : ""),
      );
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setItems(d.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load applications");
    }
  }, [review]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function send(data: Record<string, unknown>, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/role-applications", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save application");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {!review && (
        <>
          <div className="rounded-xl border bg-paper p-4">
            Current role: <strong>{currentRole.replaceAll("_", " ")}</strong>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {["TEACHER", "ASSISTANT_ADMIN"]
              .filter(
                (role) =>
                  currentRole === "STUDENT" ||
                  (currentRole === "TEACHER" && role === "ASSISTANT_ADMIN"),
              )
              .map((role) => (
                <div key={role} className="rounded-2xl border bg-paper p-5">
                  <h2 className="font-serif text-2xl">
                    {role === "TEACHER"
                      ? "Become a teacher"
                      : "Become an assistant admin"}
                  </h2>
                  <p className="my-3 text-sm text-muted">
                    {role === "TEACHER"
                      ? "Verified academic professionals."
                      : "Trusted academic community contributors."}
                  </p>
                  {items.some(
                    (i) =>
                      i.role === role &&
                      ["SUBMITTED", "IN_REVIEW", "MORE_INFO"].includes(
                        i.status,
                      ),
                  ) ? (
                    <p className="text-forest">
                      Application already in progress
                    </p>
                  ) : (
                    <Dialog
                      label={
                        role === "TEACHER"
                          ? "Teacher application"
                          : "Assistant admin application"
                      }
                      trigger={
                        <span className="inline-block rounded-full bg-forest px-4 py-2 text-white">
                          Apply
                        </span>
                      }
                    >
                      <ApplicationForm role={role} busy={busy} send={send} />
                      {error && (
                        <p role="alert" className="mt-3 text-terracotta">
                          {error}
                        </p>
                      )}
                    </Dialog>
                  )}
                </div>
              ))}
          </div>
          <h2 className="font-serif text-2xl">Application history</h2>
        </>
      )}
      {error && (
        <p role="alert" className="text-terracotta">
          {error}
        </p>
      )}
      {items.map((a) => (
        <article key={a.id} className="rounded-xl border bg-paper p-4">
          <div className="flex justify-between gap-2">
            <h3 className="font-serif text-xl">
              {a.role.replaceAll("_", " ")}
            </h3>
            <span className="rounded-full bg-leaf px-3 py-1 text-sm">
              {a.status.replaceAll("_", " ")}
            </span>
          </div>
          <p className="text-sm text-muted">
            {new Date(a.createdAt).toLocaleDateString()}
          </p>
          {a.feedback && <p className="mt-2">Feedback: {a.feedback}</p>}
          {review ? (
            <>
              <div className="my-3 rounded-lg bg-parchment p-3">
                <p>
                  {a.user.name} · {a.user.email}
                </p>
                <p className="text-sm">
                  Account created{" "}
                  {new Date(a.user.createdAt).toLocaleDateString()} ·{" "}
                  {a.user._count.notes} uploads · {a.user._count.suggestions}{" "}
                  suggestions
                </p>
              </div>
              {Object.entries(a.details).map(([k, v]) => (
                <p key={k} className="my-2 break-words text-sm">
                  <strong>{k}: </strong>
                  {String(v)}
                </p>
              ))}
              <textarea
                placeholder="Decision feedback"
                className="my-2 w-full rounded-lg border p-2"
                value={feedback[a.id] ?? ""}
                onChange={(e) =>
                  setFeedback((f) => ({ ...f, [a.id]: e.target.value }))
                }
              />
              {[
                "IN_REVIEW",
                "MORE_INFO",
                "REJECTED",
                ...(a.role === "TEACHER" ? ["APPROVED"] : []),
              ].map((status) => (
                <button
                  key={status}
                  disabled={busy}
                  className="mr-2 mt-2 rounded-full border px-3 py-1.5 text-sm"
                  onClick={() =>
                    void send(
                      { id: a.id, status, feedback: feedback[a.id] ?? "" },
                      "PATCH",
                    )
                  }
                >
                  {status}
                </button>
              ))}
              {a.role === "ASSISTANT_ADMIN" && (
                <p className="mt-3 text-sm text-muted">
                  Activation is deferred until secure two-factor authentication
                  is available.
                </p>
              )}
            </>
          ) : (
            ["SUBMITTED", "IN_REVIEW", "MORE_INFO"].includes(a.status) && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Withdraw your application?"))
                    void send({ id: a.id, status: "WITHDRAWN" }, "PATCH");
                }}
                className="mt-3 text-sm text-terracotta underline"
              >
                Withdraw application
              </button>
            )
          )}
        </article>
      ))}
      {!items.length && <p className="text-muted">No applications yet.</p>}
    </div>
  );
}
function ApplicationForm({
  role,
  send,
  busy,
}: {
  role: string;
  send: (a: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
}) {
  const [step, setStep] = useState(0),
    [values, setValues] = useState<Record<string, string>>({}),
    [agree, setAgree] = useState(false),
    [sent, setSent] = useState(false);
  const teacher = role === "TEACHER";
  const fields =
    step === 0
      ? [
          ["institution", "Institution"],
          ["department", "Department"],
        ]
      : step === 1
        ? teacher
          ? [
              ["designation", "Professional designation"],
              ["experience", "Teaching experience"],
              ["reason", "Why you are applying"],
            ]
          : [
              ["availability", "Daily availability"],
              ["experience", "Moderation experience (optional)"],
              ["reason", "Why you want to join"],
            ]
        : step === 2
          ? teacher
            ? [
                ["institutionEmail", "Institutional email"],
                ["facultyUrl", "Official faculty profile URL (HTTPS)"],
              ]
            : [
                [
                  "scenario1",
                  "A student uploads inaccurate material. How do you respond?",
                ],
                [
                  "scenario2",
                  "A friend violates community guidelines. How do you respond?",
                ],
              ]
          : [];
  return sent ? (
    <p className="rounded-lg bg-leaf p-5 text-forest">
      Application submitted. You can track the decision in application history.
    </p>
  ) : (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (step < 3) setStep((s) => s + 1);
        else if (
          await send({
            ...values,
            role,
            agreement: agree,
            experience: values.experience ?? "",
          })
        )
          setSent(true);
      }}
    >
      <div className="mb-4 grid grid-cols-4 gap-1">
        {[
          "Profile",
          "Experience",
          teacher ? "Verification" : "Assessment",
          "Agreement",
        ].map((t, i) => (
          <div key={t} className="text-xs">
            <div
              className={`mb-2 h-1 rounded ${i <= step ? "bg-forest" : "bg-line"}`}
            />
            {t}
          </div>
        ))}
      </div>
      {fields.map(([k, label]) => (
        <label className="mb-3 block text-sm" key={k}>
          {label}
          {["reason", "experience", "scenario1", "scenario2"].includes(k) ? (
            <textarea
              className="mt-1 w-full rounded-xl border bg-parchment p-3"
              required={k !== "experience"}
              minLength={
                k === "reason" ? 20 : k.startsWith("scenario") ? 10 : 0
              }
              maxLength={k === "reason" ? 2000 : 500}
              value={values[k] ?? ""}
              onChange={(e) =>
                setValues((v) => ({ ...v, [k]: e.target.value }))
              }
            />
          ) : (
            <input
              type={
                k === "institutionEmail"
                  ? "email"
                  : k === "facultyUrl"
                    ? "url"
                    : "text"
              }
              required
              maxLength={k === "facultyUrl" ? 500 : 150}
              className="mt-1 w-full rounded-xl border bg-parchment p-3"
              value={values[k] ?? ""}
              onChange={(e) =>
                setValues((v) => ({ ...v, [k]: e.target.value }))
              }
            />
          )}
        </label>
      ))}
      {step === 2 && teacher && (
        <p className="text-sm text-muted">
          Your official profile must allow a reviewer to independently verify
          your institutional affiliation. Do not submit identity documents here.
        </p>
      )}
      {step === 3 && (
        <label className="block text-sm">
          <input
            type="checkbox"
            required
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />{" "}
          I confirm the information is accurate, will protect confidential
          information and follow the{" "}
          <Link
            className="text-forest underline"
            href="/guidelines"
            target="_blank"
          >
            StudySphere guidelines
          </Link>
          . I understand approval is not automatic.
        </label>
      )}
      <div className="mt-5 flex justify-between">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="rounded-full border px-4 py-2"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <button
          disabled={busy || (step === 3 && !agree)}
          className="rounded-full bg-forest px-5 py-2 text-white disabled:opacity-40"
        >
          {step < 3 ? "Continue" : "Submit application"}
        </button>
      </div>
    </form>
  );
}
