import type { Metadata } from "next";
import { PAGE_TITLES } from "@/content/site";

export const metadata: Metadata = {
  title: PAGE_TITLES.crew,
  description: "The students, speakers and mentors who run HackByte 5.0.",
  alternates: { canonical: "/crew" },
};

/** The layout holds the text and the 3D scene of this page. */
export default function CrewPage() {
  return null;
}
