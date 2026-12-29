import { isHotkeyDigit } from "../../shared/types";
import type { ClientCommand, HotkeyDigit } from "../../shared/types";

export type ShortcutAction = "next" | "prev" | "blank" | "search";

/** The shortcut legend shown on the control panel. Kept next to the logic so they can't drift apart. */
export const SHORTCUT_HELP: { keys: string; label: string; single?: boolean }[] = [
  { keys: "→  ↓  Space  PgDn", label: "Next slide" },
  { keys: "←  ↑  PgUp", label: "Previous slide" },
  { keys: "B", label: "Blank main / show main", single: true },
  { keys: "1–0", label: "Jump to a section (set under Hotkeys)", single: true },
  { keys: "/", label: "Search songs or slides", single: true },
  { keys: "Esc", label: "Leave a text box to use shortcuts again" },
];

interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
}

/** True when the user is typing somewhere, so plain keys must keep their normal meaning. */
export function isTypingTarget(target: KeyLike["target"]): boolean {
  const tag = target?.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable === true;
}

/**
 * The shortcuts that are one printable key (B, / and 1 to 0) can be switched off, for anyone who
 * triggers them by accident or dictates by voice (WCAG 2.1.4). The choice stays in this browser.
 */
const STORE = "singleKeyShortcuts";

export function loadSingleKeys(): boolean {
  try {
    return localStorage.getItem(STORE) !== "off";
  } catch {
    return true; // storage blocked: keep the default
  }
}

export function saveSingleKeys(on: boolean) {
  try {
    localStorage.setItem(STORE, on ? "on" : "off");
  } catch {
    // nothing to do: the switch still works until the page is reloaded
  }
}

/** A number key pressed outside a text field, with no modifiers: the candidate for a section hotkey. */
export function digitFor(e: KeyLike, singleKeys = true): HotkeyDigit | null {
  if (!singleKeys || e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return null;
  return isHotkeyDigit(e.key) ? e.key : null;
}

/** Map a key press to a live action, or null if it isn't one of ours. Pure, so it is easy to test. */
export function shortcutFor(e: KeyLike, singleKeys = true): ShortcutAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return null; // browser shortcuts, and held-down keys
  if (isTypingTarget(e.target)) return null;
  switch (e.key) {
    case "ArrowRight":
    case "ArrowDown":
    case "PageDown":
    case " ":
      return "next";
    case "ArrowLeft":
    case "ArrowUp":
    case "PageUp":
      return "prev";
    case "b":
    case "B":
      return singleKeys ? "blank" : null;
    case "/":
      return singleKeys ? "search" : null;
    default:
      return null;
  }
}

/**
 * The command a shortcut sends, or null if it must not send one. With nothing live there is
 * nothing to move or blank, so a stray B cannot leave the next song starting blank.
 */
export function commandFor(action: ShortcutAction, isLive: boolean): ClientCommand | null {
  return !isLive || action === "search" ? null : { type: action };
}
