import type { Metadata } from "next";
import { PAGE_TITLES } from "@/content/site";

export const metadata: Metadata = {
  title: PAGE_TITLES.schedule,
  description: "Every event of the 36 hours, from doors open on Friday to the results on Sunday.",
  alternates: { canonical: "/schedule" },
};

/** The layout holds the text and the 3D scene of this page. */
export default function SchedulePage() {
  return null;
}
