import type { PageId } from "@/experience/types";

/** Tells the styles which page was asked for, so its text is on screen before the 3D has started. */
export function StartMark({ page }: { page: Exclude<PageId, "home"> }) {
  return <div data-start={page} hidden />;
}
