import type { Metadata } from "next";
import { auth } from "@/auth";
import { Newsreader, Source_Sans_3 } from "next/font/google";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

export const dynamic = "force-dynamic";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "StudySphere — Search. Share. Study.",
    template: "%s · StudySphere",
  },
  description:
    "A full-stack academic resource discovery platform for uploading notes and finding trusted educational resources through unified search.",
  icons: {
    icon: [{ url: "/studysphere-mark.png", type: "image/png" }],
    apple: [{ url: "/studysphere-mark.png" }],
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reuse the authenticated server session for the header and the client provider.
  const session = await auth();
  return (
    <html
      lang="en"
      data-theme="system"
      suppressHydrationWarning
      className={`${newsreader.variable} ${sourceSans.variable} h-full antialiased`}
    >
      <head>
        {/* Set the existing preference before first paint, without waiting for hydration. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var t=localStorage.getItem('studysphere-theme');if(t==='light'||t==='dark'||t==='system')document.documentElement.dataset.theme=t;}catch(e){}})();" }} />
      </head>
      <body className="min-h-full flex flex-col bg-parchment text-ink">
        <Providers session={session}>
          <SiteHeader session={session} />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
