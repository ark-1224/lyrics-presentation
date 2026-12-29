import { useEffect, useRef, useState } from "react";
import { HOTKEY_DIGITS, SECTIONS, assignHotkey, isHotkeyDigit } from "../../shared/types";
import type { SectionHotkeys, SectionId } from "../../shared/types";
import { SectionLabel } from "./SectionLabel";
import { sectionLabel } from "./sections";
import { SHORTCUT_HELP } from "./shortcuts";

interface Props {
  hotkeys: SectionHotkeys;
  /** Custom names used in the current song, so they can be given a key too. */
  customSections: SectionId[];
  /** Set when the last change could not be saved. */
  error: string;
  onChange: (next: SectionHotkeys) => void;
  /** Are B, / and the number keys on? */
  singleKeys: boolean;
  onSingleKeys: (on: boolean) => void;
  onClose: () => void;
}

/** Assign a number key to each Jump to section button. Choices are saved as they are made. */
export function HotkeysDialog({ hotkeys, customSections, error, onChange, singleKeys, onSingleKeys, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Built-in sections first, then any custom name that is in this song or already has a key.
  const custom = [...new Set([...customSections, ...(Object.keys(hotkeys) as SectionId[]).filter((s) => s.startsWith("custom:"))])];
  const rows: SectionId[] = [...SECTIONS.map((s) => s.key), ...custom];

  function choose(section: SectionId, value: string) {
    const { hotkeys: next, movedFrom } = assignHotkey(hotkeys, section, isHotkeyDigit(value) ? value : null);
    setMessage(movedFrom ? `Key ${value} moved from ${sectionLabel(movedFrom)} to ${sectionLabel(section)}.` : "");
    onChange(next);
  }

  function clearAll() {
    setMessage("");
    onChange({});
  }

  return (
    <dialog ref={ref} className="hotkeys" aria-labelledby="hotkeys-title" onClose={onClose}>
      <div className="dialog-body">
        <h2 id="hotkeys-title">Hotkeys</h2>
        <label className="field checkbox">
          <input type="checkbox" role="switch" checked={singleKeys} onChange={(e) => onSingleKeys(e.target.checked)} />
          <span>Single-key shortcuts</span>
        </label>
        <p>Covers B, / and 1 to 0, and is remembered in this browser. The arrow keys, Space, Page Up, Page Down and Esc always work.</p>
        <dl className="shortcuts" aria-label="Keyboard shortcuts">
          {SHORTCUT_HELP.map((s) => (
            <div key={s.keys} className={s.single && !singleKeys ? "off" : undefined}>
              <dt>
                {s.keys.split(/\s{2,}/).map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dt>
              <dd>
                {s.label}
                {s.single && !singleKeys && " (off)"}
              </dd>
            </div>
          ))}
        </dl>
        <h3>Section hotkeys</h3>
        <p>Press a number key while a song is live to jump to that section, the same as its Jump to button. Saved on the server, so it applies in every browser.</p>
      </div>
      <ul className="hotkeys-list">
        {rows.map((section) => (
          <li key={section}>
            <div className="hotkey-row">
              <SectionLabel section={section} />
              <select value={hotkeys[section] ?? ""} aria-label={`Key for ${sectionLabel(section)}`} onChange={(e) => choose(section, e.target.value)}>
                <option value="">None</option>
                {HOTKEY_DIGITS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </li>
        ))}
      </ul>
      <div className="hotkeys-foot">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          <p className="muted" role="status">
            {message}
          </p>
        )}
        <div className="hotkeys-buttons">
          <button type="button" className="ghost" disabled={Object.keys(hotkeys).length === 0} onClick={clearAll}>
            Clear all
          </button>
          <button type="button" className="primary" autoFocus onClick={() => ref.current?.close()}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
