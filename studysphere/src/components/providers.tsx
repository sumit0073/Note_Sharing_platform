"use client";

import { ThemeInitializer } from "@/components/appearance";
import { NotificationsProvider } from "@/components/notification-bell";
import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

export function Providers({ children, session }: { children: React.ReactNode; session: Session | null }) {
  // Reset the client session only on an account transition, including server-action login/logout.
  return (
    <SessionProvider key={session?.user?.id ?? "guest"} session={session}>
      <ThemeInitializer />
      <NotificationsProvider>{children}</NotificationsProvider>
    </SessionProvider>
  );
}
