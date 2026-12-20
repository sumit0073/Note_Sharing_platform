import { describe, expect, it, vi } from "vitest";
import React from "react";
import type { Session } from "next-auth";

vi.mock("next-auth/react", () => ({ SessionProvider: () => null }));
vi.mock("@/components/appearance", () => ({ ThemeInitializer: () => null }));
vi.mock("@/components/notification-bell", () => ({ NotificationsProvider: () => null }));
import { Providers } from "@/components/providers";

describe("notification session initialization", () => {
  it("reuses the server session and resets the client provider on account changes", () => {
    const session = { user: { id: "test-student" }, expires: "2099-01-01" } as Session;
    const guest = Providers({ children: React.createElement("div"), session: null });
    const student = Providers({ children: React.createElement("div"), session });
    const renewed = Providers({ children: null, session: { ...session, expires: "2099-01-02" } });
    expect(guest.props.session).toBeNull();
    expect(student.props.session).toBe(session);
    expect(student.key).not.toBe(guest.key);
    expect(renewed.key).toBe(student.key);
  });
});
