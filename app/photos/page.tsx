import type { Metadata } from "next";
import { PAGE_TITLES } from "@/content/site";

export const metadata: Metadata = {
  title: PAGE_TITLES.photos,
  description: "What HackByte looked like last year.",
  alternates: { canonical: "/photos" },
};

/** The layout holds the text and the 3D scene of this page. */
export default function PhotosPage() {
  return null;
}
