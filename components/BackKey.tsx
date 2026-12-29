import type { ComponentProps } from "react";
import { Key } from "./Key";

type BackKeyProps =
  (Pick<ComponentProps<"button">, "id"> & { "data-action": string }) | { href: string };

/** The way out of something that was opened. It stands apart from the other keys, above the title. */
export function BackKey(props: BackKeyProps) {
  return (
    <Key {...props} size="small" tone="white">
      <span className="back-label">
        <i className="back-arrow" />
        Back
      </span>
    </Key>
  );
}
