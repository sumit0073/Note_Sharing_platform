"use client";

import { ThemeInitializer } from "@/components/appearance";
import { NotificationsProvider } from "@/components/notification-bell";
import { SessionProvider } from "next-auth/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeInitializer />
      <NotificationsProvider>{children}</NotificationsProvider>
    </SessionProvider>
  );
}
