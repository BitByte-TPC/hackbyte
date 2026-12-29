import type { Metadata, Viewport } from "next";
import { Figtree, Geist_Mono, Jersey_10 } from "next/font/google";
import type { ReactNode } from "react";
import { Chapters } from "@/components/Chapters";
import { Experience } from "@/components/Experience";
import { Fallback } from "@/components/Fallback";
import { Header } from "@/components/Header";
import { Crew, Menu, Photos, Schedule } from "@/components/Pages";
import { ROUTES, SITE } from "@/content/site";
import "./globals.css";

const display = Jersey_10({ weight: "400", subsets: ["latin"], variable: "--font-display" });
// The brand font is PP Pangram Sans, which needs a paid licence. Swap it in here once there is one.
const text = Figtree({ subsets: ["latin"], variable: "--font-text" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  keywords: ["Hackathon", "IIITDMJ", "Coding", "HackByte", "Jabalpur", "Tech Event"],
  openGraph: {
    title: SITE.title,
    description: SITE.description,
    url: SITE.url,
    siteName: "HackByte",
    locale: "en_US",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

/**
 * All panels are part of every page, because the 3D moves between pages without loading a new one.
 * See experience/navigation.ts.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <head>
        <link rel="preload" href="/models/ghost.glb" as="fetch" crossOrigin="anonymous" />
      </head>
      <body data-page="home" data-section="boot" data-tone="dark">
        <Experience />
        <a className="skip-link" href={ROUTES.ask}>
          Skip to questions
        </a>
        <Header />
        <main>
          {children}
          <Chapters />
          <Schedule />
          <Crew />
          <Photos />
        </main>
        <Menu />
        <div id="label" className="label" aria-hidden="true" />
        <div id="toast" className="toast" role="status" />
        <div id="flash" className="flash" aria-hidden="true" />
        <div id="progress" className="progress" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
        <div id="track" aria-hidden="true" />
        <Fallback />
        <noscript>
          <style>{".fallback { display: grid !important; }"}</style>
        </noscript>
      </body>
    </html>
  );
}
