"use client";

import { ThemeInitializer } from "@/components/appearance";
import { SessionProvider } from "next-auth/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeInitializer />
      {children}
    </SessionProvider>
  );
}
