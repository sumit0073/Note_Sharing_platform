"use client";

import { ThemeInitializer } from "@/components/appearance";
import { NotificationsProvider } from "@/components/notification-bell";
import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

export function Providers({ children, session }: { children: React.ReactNode; session: Session | null }) {
  return (
    <SessionProvider session={session}>
      <ThemeInitializer />
      <NotificationsProvider>{children}</NotificationsProvider>
    </SessionProvider>
  );
}
