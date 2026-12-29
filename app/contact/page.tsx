import { StartMark } from "@/components/StartMark";
import { describePage } from "../metadata";

export const metadata = describePage(
  "contact",
  "Email, chat or find the team of HackByte 5.0 at IIITDM Jabalpur.",
);

/** The layout holds the text and the 3D scene of this page. */
export default function ContactPage() {
  return <StartMark page="contact" />;
}
