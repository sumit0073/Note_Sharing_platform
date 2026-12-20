"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  FileText,
  GraduationCap,
  LockKeyhole,
  Palette,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Appearance } from "@/components/appearance";
import { RoleApplications } from "@/components/role-applications";
import { DEPARTMENTS, ROLE_LABELS, SEMESTERS, type Role } from "@/lib/constants";
import { dashboardForRole } from "@/lib/permissions";
import type { ProfileDetails } from "@/lib/profile";

const sections = [
  { id: "personal", label: "Personal profile", icon: UserRound },
  { id: "academic", label: "Academic information", icon: GraduationCap },
  { id: "roles", label: "Role applications", icon: FileText },
  { id: "security", label: "Account security", icon: ShieldCheck },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy & account", icon: LockKeyhole },
] as const;
type Section = (typeof sections)[number]["id"];
type EditableField = Exclude<keyof ProfileDetails, "email" | "emailVerified">;

const inputClass =
  "w-full min-w-0 rounded-xl border border-line bg-paper px-4 py-3 text-ink placeholder:text-muted focus:border-forest focus:outline-2 focus:outline-offset-2 focus:outline-forest/30";
const fieldLabelClass = "mb-2 block text-sm font-medium text-ink";

const MOBILE_QUERY = "(max-width: 767px)";
function subscribeMobile(callback: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function getMobile() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function Field({ label, children, id }: { label: string; children: ReactNode; id: string }) {
  return (
    <div className="min-w-0">
      <label className={fieldLabelClass} htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function SettingsLink({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link href={href} className="group flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-4 hover:bg-parchment focus-visible:outline-2 focus-visible:outline-forest">
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted">{description}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-forest" aria-hidden="true" />
    </Link>
  );
}

export function ProfileSettings({ initial, role, initialSection = "personal" }: { initial: ProfileDetails; role: Role; initialSection?: Section }) {
  const router = useRouter();
  const [active, setActive] = useState<Section>(initialSection);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ section: Section; success: boolean; text: string } | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const mobile = useSyncExternalStore(subscribeMobile, getMobile, () => false);
  const current = sections.find((section) => section.id === active)!;

  function selectSection(id: Section, focus = false) {
    if (id === active) return;
    setActive(id);
    if (focus) navRef.current?.querySelector<HTMLElement>("#settings-tab-" + id)?.focus();
    // A user switching a section midway through a long form should land at
    // the start of the new panel, below the sticky settings navigation.
    requestAnimationFrame(() => {
      const panel = panelRef.current;
      const nav = navRef.current;
      if (!panel || !nav) return;
      const offset = mobile ? nav.getBoundingClientRect().bottom + 12 : 88;
      const top = panel.getBoundingClientRect().top;
      if (top < offset) {
        window.scrollBy({
          top: top - offset,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const nextKey = "ArrowDown";
    const previousKey = "ArrowUp";
    let next = index;
    if (event.key === nextKey) next = (index + 1) % sections.length;
    else if (event.key === previousKey) next = (index + sections.length - 1) % sections.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = sections.length - 1;
    else return;
    event.preventDefault();
    selectSection(sections[next].id, true);
  }

  function change<K extends EditableField>(field: K, value: ProfileDetails[K]) {
    setDraft((profile) => ({ ...profile, [field]: value }));
    if (feedback?.section === active) setFeedback(null);
  }

  const academicFields: EditableField[] = [
    "institution", "department",
    ...(role === "STUDENT" ? (["program", "semester"] as const) : []),
    ...(role === "TEACHER" ? (["designation", "teachingExperience"] as const) : []),
  ];
  const fields: EditableField[] = active === "personal" ? ["name", "bio"] : academicFields;
  const dirty = fields.some((field) => draft[field] !== saved[field]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !dirty) return;
    const section = active;
    const keys = [...fields];
    const changes = Object.fromEntries(keys.map((field) => [field, draft[field]]));
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok || !result.data) {
        throw new Error(result?.error ?? "Unable to save changes. Please try again.");
      }
      const updated = result.data as ProfileDetails;
      setSaved(updated);
      setDraft((current) => ({
        ...current,
        ...Object.fromEntries(keys.map((field) => [field, updated[field]])),
      }));
      setFeedback({ section, success: true, text: "Changes saved." });
      router.refresh();
    } catch (error) {
      setFeedback({ section, success: false, text: error instanceof Error ? error.message : "Unable to save changes." });
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setDraft((current) => ({
      ...current,
      ...Object.fromEntries(fields.map((key) => [key, saved[key]])),
    }));
    setFeedback(null);
  }

  function textField(label: string, field: Exclude<EditableField, "semester">, maxLength: number, placeholder: string, required = false) {
    return (
      <Field label={label} id={field}>
        <input
          id={field}
          name={field}
          className={inputClass}
          maxLength={maxLength}
          minLength={required ? 2 : undefined}
          required={required}
          placeholder={placeholder}
          value={draft[field] ?? ""}
          onChange={(event) => change(field, event.target.value)}
        />
      </Field>
    );
  }

  const initials = saved.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "U";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6 sm:pt-9 [--settings-header:69px] sm:[--settings-header:73px]">
      <Link href={dashboardForRole(role)} className="inline-flex items-center gap-2 text-sm text-forest hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
      </Link>
      <div className="mb-6 mt-4 flex flex-wrap items-center justify-between gap-3 sm:mb-8">
        <div>
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Profile &amp; Settings</h1>
          <p className="mt-2 text-muted">Manage your StudySphere account and preferences.</p>
        </div>
        <span className="rounded-full border border-line bg-paper px-4 py-2 text-sm font-medium text-forest-dark">
          {ROLE_LABELS[role]}
        </span>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-6">
        <div ref={navRef} className="sticky top-[var(--settings-header)] z-30 min-w-0 self-start bg-parchment py-2 md:top-24 md:rounded-2xl md:border md:border-line md:bg-paper md:p-2">
          <div className="md:hidden">
            <label className="sr-only" htmlFor="settings-section">Settings section</label>
            <div className="relative">
              <select
                id="settings-section"
                aria-controls="settings-panel"
                value={active}
                onChange={(event) => selectSection(event.target.value as Section)}
                className="w-full appearance-none rounded-xl border border-line bg-paper px-4 py-3.5 pr-12 text-base font-medium text-ink focus:border-forest focus:outline-2 focus:outline-offset-2 focus:outline-forest/30"
              >
                {sections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-forest" aria-hidden="true" />
            </div>
          </div>
          <div
            role="tablist"
            aria-label="Profile and settings sections"
            aria-orientation="vertical"
            className="hidden min-w-0 flex-col gap-2 md:flex"
          >
            {sections.map((section, index) => {
              const Icon = section.icon;
              const selected = active === section.id;
              return (
                <button
                  type="button"
                  key={section.id}
                  id={"settings-tab-" + section.id}
                  aria-controls="settings-panel"
                  aria-selected={selected}
                  role="tab"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectSection(section.id)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  className={"flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border px-4 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-forest md:w-full md:whitespace-normal md:rounded-xl md:border-transparent md:px-3 " +
                    (selected ? "border-forest bg-forest text-white md:bg-leaf md:text-forest-dark" : "border-line bg-paper text-muted hover:bg-leaf hover:text-forest-dark")}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {section.label}
                </button>
              );
            })}
          </div>
        </div>
        <section
          id="settings-panel"
          role={mobile ? "region" : "tabpanel"}
          aria-labelledby={mobile ? "settings-heading" : "settings-tab-" + active}
          ref={panelRef}
          tabIndex={0}
          className="min-w-0 rounded-2xl border border-line bg-paper p-5 focus-visible:outline-2 focus-visible:outline-forest sm:p-8"
        >
          <h2 id="settings-heading" className="font-serif text-3xl">{current.label}</h2>
          {(active === "personal" || active === "academic") && (
            <form onSubmit={save} className="mt-6">
              <fieldset disabled={saving} className="min-w-0 space-y-5 disabled:opacity-75">
                {active === "personal" ? (
                  <>
                    <div className="flex items-center gap-4 border-b border-line pb-5">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-leaf font-serif text-2xl text-forest-dark" aria-hidden="true">{initials}</div>
                      <div className="min-w-0">
                        <p className="break-words text-lg font-semibold">{saved.name}</p>
                        <p className="text-sm text-muted">{ROLE_LABELS[role]}</p>
                      </div>
                    </div>
                    {textField("Full name", "name", 80, "Your name", true)}
                    <Field label="Email address" id="email">
                      <input className={inputClass + " bg-parchment/50 text-muted"} id="email" type="email" value={saved.email} readOnly />
                      {saved.emailVerified && <p className="mt-2 flex items-center gap-1.5 text-sm text-forest-dark"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Email verified</p>}
                      <p className="mt-1 text-sm text-muted">Account email is managed separately.</p>
                    </Field>
                    <Field label="Bio (optional)" id="bio">
                      <textarea id="bio" rows={4} maxLength={400} className={inputClass + " resize-y"} placeholder="Tell the community a little about yourself" value={draft.bio ?? ""} onChange={(event) => change("bio", event.target.value)} />
                      <p className="mt-1 text-right text-xs text-muted">{draft.bio?.length ?? 0}/400</p>
                    </Field>
                  </>
                ) : (
                  <>
                    {textField("University or institution", "institution", 150, "Enter your institution")}
                    <Field label="Department" id="department">
                      <input id="department" list="department-options" className={inputClass} maxLength={80} placeholder="Choose or enter your department" value={draft.department ?? ""} onChange={(event) => change("department", event.target.value)} />
                      <datalist id="department-options">{DEPARTMENTS.map((department) => <option key={department} value={department} />)}</datalist>
                    </Field>
                    {role === "STUDENT" && (
                      <>
                        {textField("Degree / program", "program", 100, "e.g. B.Tech Computer Science")}
                        <Field label="Semester" id="semester">
                          <select id="semester" className={inputClass} value={draft.semester ?? ""} onChange={(event) => change("semester", event.target.value ? Number(event.target.value) : null)}>
                            <option value="">Select semester</option>
                            {SEMESTERS.map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}
                          </select>
                        </Field>
                      </>
                    )}
                    {role === "TEACHER" && (
                      <>
                        {textField("Designation", "designation", 100, "e.g. Assistant Professor")}
                        {textField("Teaching experience", "teachingExperience", 80, "e.g. 5 years")}
                        <p className="rounded-xl bg-parchment p-3 text-sm text-muted">Academic profile details are self-reported. Changing them does not verify a new institution or alter your approved role.</p>
                      </>
                    )}
                  </>
                )}
                <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
                  <button type="submit" disabled={!dirty || saving} className="rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
                  {dirty && <button type="button" onClick={cancel} className="rounded-full border border-line px-5 py-3 hover:bg-parchment">Cancel</button>}
                </div>
              </fieldset>
              {feedback?.section === active && <p role={feedback.success ? "status" : "alert"} className={"mt-3 text-sm " + (feedback.success ? "text-forest-dark" : "text-terracotta")}>{feedback.text}</p>}
            </form>
          )}
          {active === "roles" && <div className="mt-6"><RoleApplications currentRole={role} /></div>}
          {active === "security" && (
            <div className="mt-6 space-y-3">
              <SettingsLink href="/forgot-password" title="Reset password" description="Use the existing verified-email password reset process." />
              <p className="rounded-xl bg-parchment p-4 text-sm text-muted">Active session management and two-factor authentication will be added in the next security update.</p>
            </div>
          )}
          {active === "appearance" && <div className="mt-6"><Appearance showHeading={false} /></div>}
          {active === "notifications" && (
            <div className="mt-6 space-y-3">
              <SettingsLink href="/notifications" title="Notification centre" description="Review and manage document, suggestion, and role application updates." />
              <p className="text-sm text-muted">Individual notification preferences are not available yet.</p>
            </div>
          )}
          {active === "privacy" && (
            <div className="mt-6 space-y-3">
              <div className="rounded-xl border border-line p-4">
                <h3 className="font-sans font-medium">Account identity</h3>
                <p className="mt-1 text-sm text-muted">Your name and role identify your contributions. Your email is used for account access and verification.</p>
              </div>
              <SettingsLink href="/guidelines" title="Community guidelines" description="Review the current StudySphere community standards." />
              <SettingsLink href="/support" title="Account support" description="Request help with privacy or your account." />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
