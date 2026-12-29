import type { ReactNode } from "react";
import type { SectionId, Tone } from "@/experience/types";

interface PanelProps {
  section: SectionId;
  tone?: Tone;
  id?: string;
  /** On screen before the 3D has started. */
  isFirst?: boolean;
  children: ReactNode;
}

/** One screen of text over a 3D scene. The two scroll together. */
export function Panel({ section, tone = "dark", id, isFirst = false, children }: PanelProps) {
  return (
    <section
      id={id}
      className={`panel ${section} ${isFirst ? "on" : ""}`}
      data-section={section}
      data-tone={tone}
    >
      {children}
    </section>
  );
}
