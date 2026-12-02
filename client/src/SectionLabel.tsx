import type { SlideSection } from "../../shared/types";
import { sectionClass, sectionLabel } from "./sections";

/** A section's name with its hue as a small dot. The hue never carries meaning on its own: the text always does. */
export function SectionLabel({ section, className = "" }: { section: SlideSection; className?: string }) {
  if (!section) return null;
  return (
    <span className={`section-label ${sectionClass(section)} ${className}`.trim()}>
      <span className="sec-dot" aria-hidden />
      <span className="section-label-text">{sectionLabel(section)}</span>
    </span>
  );
}
