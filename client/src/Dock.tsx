import type { PointerEvent, ReactNode } from "react";

export type DockTab = "backgrounds" | "style" | "find";

export const DOCK_TABS: { id: DockTab; label: string }[] = [
  { id: "backgrounds", label: "Backgrounds" },
  { id: "style", label: "Text style" },
  { id: "find", label: "Find lyrics" },
];

interface Props {
  /** Which panel is showing; null while the dock is closed. */
  open: DockTab | null;
  onOpen: (tab: DockTab | null) => void;
  /** What the open panel changes, and whether that is on screen right now. */
  hint: string;
  /** Shown in the bar whether the dock is open or not, e.g. an upload in progress. */
  status: ReactNode;
  children: ReactNode;
}

/** Controls whose value the arrow keys or Space would change. */
const ADJUSTABLE = 'select, input[type="range"], input[type="color"], input[type="checkbox"]';

/** Mark a control as used with the mouse, so the control panel leaves the arrow keys with the slides. */
function markPointer(e: PointerEvent<HTMLDivElement>) {
  const hit = (e.target as Element).closest(`${ADJUSTABLE}, label`);
  const control = hit instanceof HTMLLabelElement ? hit.control : hit;
  if (control instanceof HTMLElement && control.matches(ADJUSTABLE)) control.dataset.pointer = "";
}

/** The strip along the bottom: backgrounds, text style and find lyrics, closed until asked for. */
export function Dock({ open, onOpen, hint, status, children }: Props) {
  return (
    <section className={`dock${open ? " open" : ""}`} aria-label="Backgrounds, text style and find lyrics">
      <div className="dock-bar">
        {DOCK_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="dock-tab"
            aria-expanded={open === t.id}
            aria-controls="dock-panel"
            onClick={() => onOpen(open === t.id ? null : t.id)}
          >
            {t.label}
          </button>
        ))}
        <span className="dock-hint muted">{open ? hint : ""}</span>
        {status}
        {open && (
          <button type="button" className="sm ghost" onClick={() => onOpen(null)}>
            Close
          </button>
        )}
      </div>
      <div
        id="dock-panel"
        className="dock-panel"
        hidden={!open}
        onPointerDownCapture={markPointer}
        onBlurCapture={(e) => delete (e.target as HTMLElement).dataset.pointer}
      >
        {open && children}
      </div>
    </section>
  );
}
