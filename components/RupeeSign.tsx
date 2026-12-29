import type { SVGProps } from "react";

/** Jersey 10 has no rupee sign, so this one is drawn on the same pixel grid. */
export function RupeeSign(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 6 10" fill="currentColor" role="img" aria-label="Rs " {...props}>
      <path d="M0 0h6v1H4v2h2v1H5v1H4v1H2v1h1v1h1v1h1v1H4V9H3V8H2V7H1V6H0V5h3V4H0V3h3V1H0z" />
    </svg>
  );
}
