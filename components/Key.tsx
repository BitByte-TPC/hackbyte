import type { ComponentProps, CSSProperties, ReactNode } from "react";

/** How many slices make up the side of the keycap, by size. */
const LAYERS = { small: 9, medium: 13, large: 18 };

interface KeyStyle {
  size?: keyof typeof LAYERS;
  /** Mint is for signing up, and for turning the monitor on. */
  tone?: "mint" | "white" | "ink";
}

type KeyProps = KeyStyle & (ComponentProps<"button"> | (ComponentProps<"a"> & { href: string }));

const cssVariables = (variables: Record<`--${string}`, number>) => variables as CSSProperties;

function KeyFace({ layers, children }: { layers: number; children: ReactNode }) {
  return (
    <span className="key-body" style={cssVariables({ "--layers": layers })}>
      <span className="key-shadow" />
      {Array.from({ length: layers }, (_, i) => (
        <span key={i} className="key-layer" style={cssVariables({ "--layer": i })} />
      ))}
      <span className="key-top">{children}</span>
    </span>
  );
}

/** The one button of the site: flat at rest, an isometric keycap on hover, pressed on click. */
export function Key({ size = "medium", tone = "mint", children, ...props }: KeyProps) {
  const className = `key key-${size} key-${tone}`;
  const face = <KeyFace layers={LAYERS[size]}>{children}</KeyFace>;
  return "href" in props ? (
    <a className={className} {...props}>
      {face}
    </a>
  ) : (
    <button className={className} type="button" {...props}>
      {face}
    </button>
  );
}
