import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import type { ProfileDetails } from "@/lib/profile";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/role-applications", () => ({ RoleApplications: () => "Application forms and history" }));

import { ProfileSettings } from "@/app/profile/profile-form";

const profile: ProfileDetails = {
  name: "Sample Student", email: "student@example.test", emailVerified: true,
  department: "Computer Science", semester: 7, bio: null,
  institution: "Sample University", program: "B.Tech", designation: null, teachingExperience: null,
};

function render(initialSection?: "personal" | "academic" | "roles" | "privacy") {
  return renderToStaticMarkup(createElement(ProfileSettings, { initial: profile, role: "STUDENT", initialSection }));
}

describe("profile settings responsive navigation", () => {
  it("provides all seven settings options in a native mobile dropdown and a vertical desktop tab list", () => {
    const html = render();
    expect(html).toContain('id="settings-section"');
    expect(html).toContain('aria-orientation="vertical"');
    for (const id of ["personal", "academic", "roles", "security", "appearance", "notifications", "privacy"]) {
      expect(html).toContain(`value="${id}"`);
      expect(html).toContain(`id="settings-tab-${id}"`);
    }
    expect(html).toContain('value="personal" selected=""');
  });
  it("supports opening the applications panel directly", () => {
    const html = render("roles");
    expect(html).toContain('value="roles" selected=""');
    expect(html).toContain('Application forms and history');
    expect(html).not.toContain('name="name"');
  });
  it("does not inject role applications into the privacy panel", () => {
    const html = render("privacy");
    expect(html).toContain('Account identity');
    expect(html).not.toContain('Application forms and history');
  });
});
