import { describe, expect, it } from "vitest";
import {
  mobileWorkspaceLinks,
  navigationLinkActive,
  workspaceLinks,
} from "@/lib/workspace-navigation";

describe("workspace navigation", () => {
  it.each([
    ["STUDENT", "/dashboard"],
    ["TEACHER", "/teacher"],
    ["ADMIN", "/admin"],
    ["ASSISTANT_ADMIN", "/assistant-admin"],
  ])("uses the correct role dashboard for %s", (role, href) => {
    expect(workspaceLinks(role)[0].href).toBe(href);
    expect(mobileWorkspaceLinks(role)[0].href).toBe(href);
  });
  it("makes every desktop workspace destination available inside the mobile drawer", () => {
    const desktop = workspaceLinks("STUDENT").map((link) => link.href);
    const mobile = mobileWorkspaceLinks("STUDENT").map((link) => link.href);
    expect(mobile).toEqual(expect.arrayContaining(desktop));
    expect(new Set(mobile).size).toBe(mobile.length);
    expect(mobile).toContain("/upload");
    expect(mobile).toContain("/search");
  });
  it("matches subpages, not similarly named paths", () => {
    expect(navigationLinkActive("/profile/applications", "/profile")).toBe(
      true,
    );
    expect(navigationLinkActive("/profile", "/profile")).toBe(true);
    expect(navigationLinkActive("/profile-other", "/profile")).toBe(false);
  });
});
