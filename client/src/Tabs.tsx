import { useRef } from "react";
import type { KeyboardEvent } from "react";

interface Props<T extends string> {
  /** Names the tab list for assistive tech. */
  label: string;
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  /** The id of the panel these tabs control. */
  panelId: string;
}

/**
 * Tabs that follow the keyboard pattern they announce: the selected tab is the one tab stop,
 * Left and Right (and Home and End) move between tabs and select them.
 */
export function Tabs<T extends string>({ label, tabs, value, onChange, panelId }: Props<T>) {
  const refs = useRef(new Map<T, HTMLButtonElement>());

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    const tab = next === null ? undefined : tabs[next];
    if (!tab) return;
    e.preventDefault();
    onChange(tab.id);
    refs.current.get(tab.id)?.focus();
  }

  return (
    <div className="tabs" role="tablist" aria-label={label} data-own-keys>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            if (el) refs.current.set(t.id, el);
            else refs.current.delete(t.id);
          }}
          type="button"
          role="tab"
          id={`tab-${t.id}`}
          aria-selected={value === t.id}
          aria-controls={panelId}
          tabIndex={value === t.id ? 0 : -1}
          onClick={(e) => {
            onChange(t.id);
            // After a mouse click the arrow keys and Space should go back to moving slides,
            // not switch tabs. (detail is 0 for a keyboard "click", which keeps focus.)
            if (e.detail > 0) e.currentTarget.blur();
          }}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
