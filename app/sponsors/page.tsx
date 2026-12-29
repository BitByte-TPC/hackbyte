import { StartMark } from "@/components/StartMark";
import { describePage } from "../metadata";

export const metadata = describePage(
  "shelf",
  "The title, gold, silver, food and platform sponsors of HackByte 5.0.",
);

/** The layout holds the text and the 3D scene of this page. */
export default function SponsorShelfPage() {
  return <StartMark page="shelf" />;
}
