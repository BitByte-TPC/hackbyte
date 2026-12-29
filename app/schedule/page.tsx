import { StartMark } from "@/components/StartMark";
import { describePage } from "../metadata";

export const metadata = describePage(
  "schedule",
  "Every event of the 36 hours, from doors open on Friday to the results on Sunday.",
);

/** The layout holds the text and the 3D scene of this page. */
export default function SchedulePage() {
  return <StartMark page="schedule" />;
}
