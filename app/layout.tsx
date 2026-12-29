import type { Metadata, Viewport } from "next";
import { Figtree, Geist_Mono, Jersey_10 } from "next/font/google";
import type { ReactNode } from "react";
import { Chapters } from "@/components/Chapters";
import { Experience } from "@/components/Experience";
import { Fallback } from "@/components/Fallback";
import { Header } from "@/components/Header";
import { Contact, Crew, Menu, Photos, Schedule } from "@/components/Pages";
import { PersonCard } from "@/components/Person";
import { SponsorPages } from "@/components/SponsorPages";
import { SponsorShelf } from "@/components/SponsorShelf";
import { EarlyScript } from "@/components/EarlyScript";
import { ROUTES, SITE } from "@/content/site";
import { ORIGIN } from "./metadata";
import "./globals.css";

const display = Jersey_10({ weight: "400", subsets: ["latin"], variable: "--font-display" });
// The brand font is PP Pangram Sans, which needs a paid licence. Swap it in here once there is one.
const text = Figtree({ subsets: ["latin"], variable: "--font-text" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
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
        <EarlyScript />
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
          <Contact />
          <SponsorShelf />
          <SponsorPages />
        </main>
        <PersonCard />
        <Menu />
        <div id="label" className="label" aria-hidden="true" />
        <div id="toast" className="toast" role="status" />
        <div id="flash" className="flash" aria-hidden="true" />
        <div id="progress" className="progress" role="status">
          <span className="visually-hidden">Loading</span>
          <p className="progress-slow">Slow internet. Still loading.</p>
          <p className="progress-offline">No internet. This will go on when it is back.</p>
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
