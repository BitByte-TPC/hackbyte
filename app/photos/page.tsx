import { StartMark } from "@/components/StartMark";
import { describePage } from "../metadata";

export const metadata = describePage("photos", "What HackByte looked like last year.");

/** The layout holds the text and the 3D scene of this page. */
export default function PhotosPage() {
  return <StartMark page="photos" />;
}
