import type { ComponentProps } from "react";

type BackKeyProps =
  | (Pick<ComponentProps<"button">, "id"> & { "data-action": string })
  | { href: string; "data-sponsor-back"?: boolean };

/** Pixels of the arrow, as [x, y, width, height]. */
const ARROW = [
  [3, 0, 1, 1],
  [2, 1, 2, 1],
  [1, 2, 2, 1],
  [0, 3, 9, 1],
  [1, 4, 2, 1],
  [2, 5, 2, 1],
  [3, 6, 1, 1],
];

/** The way out of something that was opened. Only text, so it never competes with the real keys. */
export function BackKey(props: BackKeyProps) {
  const label = (
    <>
      <svg viewBox="0 0 9 7" shapeRendering="crispEdges" aria-hidden="true">
        {ARROW.map(([x, y, width, height]) => (
          <rect key={y} x={x} y={y} width={width} height={height} />
        ))}
      </svg>
      Back
    </>
  );
  return "href" in props ? (
    <a className="back" {...props}>
      {label}
    </a>
  ) : (
    <button className="back" type="button" {...props}>
      {label}
    </button>
  );
}
