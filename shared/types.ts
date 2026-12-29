// Types and helpers shared by the server and the browser (no runtime dependencies).

// ---- Styling settings (stored per presentation) ---------------------------------------------

/** Web-safe font stacks. The key is stored in settings; the css is what gets rendered. */
export const FONTS = {
  sans: { label: "Sans-serif", css: 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
  arial: { label: "Arial", css: "Arial, Helvetica, sans-serif" },
  verdana: { label: "Verdana", css: "Verdana, Geneva, sans-serif" },
  trebuchet: { label: "Trebuchet", css: '"Trebuchet MS", Helvetica, sans-serif' },
  georgia: { label: "Georgia (serif)", css: 'Georgia, "Times New Roman", serif' },
  impact: { label: "Impact (bold)", css: 'Impact, "Arial Narrow Bold", sans-serif' },
  mono: { label: "Monospace", css: '"Courier New", Courier, monospace' },
} as const;
export type FontKey = keyof typeof FONTS;

export type Align = "left" | "center" | "right";

export interface DisplayStyle {
  font: FontKey;
  /** Text size as a percentage of the screen HEIGHT, so it scales the same at 1080p and 4K. */
  fontSize: number;
  color: string; // #rrggbb
  align: Align;
  /** Where the text block sits: 0 = top edge, 50 = centred, 100 = bottom edge. */
  vertical: number;
  /** Outline/shadow strength for readability over bright video: 0 (none) to 10. */
  shadow: number;
  bold: boolean;
}

export interface MainStyle extends DisplayStyle {
  videoId: number | null;
}
export interface SingersStyle extends DisplayStyle {
  backgroundColor: string; // #rrggbb
}

export interface PresentationSettings {
  main: MainStyle;
  singers: SingersStyle;
}

export const DEFAULT_SETTINGS: PresentationSettings = {
  main: {
    font: "sans",
    fontSize: 7,
    color: "#ffffff",
    align: "center",
    vertical: 50,
    shadow: 6,
    bold: true,
    videoId: null,
  },
  singers: {
    font: "sans",
    fontSize: 9,
    color: "#ffffff",
    align: "center",
    vertical: 50,
    shadow: 0,
    bold: true,
    backgroundColor: "#000000",
  },
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const ALIGNS: Align[] = ["left", "center", "right"];

function num(raw: unknown, min: number, max: number, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : fallback;
}
function hex(raw: unknown, fallback: string): string {
  return typeof raw === "string" && HEX.test(raw) ? raw.toLowerCase() : fallback;
}
function isObject(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw);
}

function normalizeStyle(raw: unknown, d: DisplayStyle): DisplayStyle {
  const r = isObject(raw) ? raw : {};
  return {
    font: typeof r.font === "string" && r.font in FONTS ? (r.font as FontKey) : d.font,
    fontSize: num(r.fontSize, 1, 25, d.fontSize),
    color: hex(r.color, d.color),
    align: ALIGNS.includes(r.align as Align) ? (r.align as Align) : d.align,
    vertical: num(r.vertical, 0, 100, d.vertical),
    shadow: num(r.shadow, 0, 10, d.shadow),
    bold: typeof r.bold === "boolean" ? r.bold : d.bold,
  };
}

/**
 * Turn anything (stored JSON, a client patch) into a complete, valid settings object:
 * unknown or invalid fields fall back to defaults, numbers are clamped.
 */
export function normalizeSettings(raw: unknown): PresentationSettings {
  const r = isObject(raw) ? raw : {};
  const main: Record<string, unknown> = isObject(r.main) ? r.main : {};
  const singers: Record<string, unknown> = isObject(r.singers) ? r.singers : {};
  const videoId = main.videoId;
  return {
    main: {
      ...normalizeStyle(main, DEFAULT_SETTINGS.main),
      videoId: typeof videoId === "number" && Number.isInteger(videoId) && videoId > 0 ? videoId : null,
    },
    singers: {
      ...normalizeStyle(singers, DEFAULT_SETTINGS.singers),
      backgroundColor: hex(singers.backgroundColor, DEFAULT_SETTINGS.singers.backgroundColor),
    },
  };
}

/** Apply a partial update (e.g. only `{main: {fontSize: 9}}`) on top of current settings. */
export function mergeSettings(current: PresentationSettings, patch: unknown): PresentationSettings {
  const p = isObject(patch) ? patch : {};
  return normalizeSettings({
    main: { ...current.main, ...(isObject(p.main) ? p.main : {}) },
    singers: { ...current.singers, ...(isObject(p.singers) ? p.singers : {}) },
  });
}

// ---- Song sections (Verse, Chorus, Bridge...) ----------------------------------------------

/** The labels a slide can carry. The operator sets one per slide; the Live panel then offers a jump button per label. */
export const SECTIONS = [
  { key: "intro", label: "Intro" },
  { key: "verse", label: "Verse" },
  { key: "pre-chorus", label: "Pre-chorus" },
  { key: "chorus", label: "Chorus" },
  { key: "bridge", label: "Bridge" },
  { key: "tag", label: "Tag" },
  { key: "outro", label: "Outro" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
/** A name the operator typed ("custom:Refrain"). The prefix keeps it apart from the built-in keys. */
export type CustomSection = `custom:${string}`;
export type SectionId = SectionKey | CustomSection;
/** "" means the slide has no section. */
export type SlideSection = SectionId | "";

export const MAX_SECTION_NAME = 30;
export const CUSTOM_PREFIX = "custom:";

export const isSectionKey = (v: unknown): v is SectionKey => SECTIONS.some((s) => s.key === v);

/**
 * The section to store for a typed name, or undefined if the name can't be used (empty or too long).
 * Extra spaces are removed, and a built-in name ("chorus") gives the built-in section,
 * so a song never ends up with two Chorus buttons.
 */
export function sectionFromName(typed: string): SectionId | undefined {
  const name = typed.replace(/\s+/g, " ").trim();
  if (name.length === 0 || name.length > MAX_SECTION_NAME || /\p{Cc}/u.test(name)) return undefined;
  const builtIn = SECTIONS.find((s) => s.label.toLowerCase() === name.toLowerCase());
  return builtIn ? builtIn.key : `${CUSTOM_PREFIX}${name}`;
}

/** True for a custom section in exactly the form `sectionFromName` produces. */
export const isCustomSection = (v: unknown): v is CustomSection =>
  typeof v === "string" && v.startsWith(CUSTOM_PREFIX) && sectionFromName(v.slice(CUSTOM_PREFIX.length)) === v;

export const isSectionId = (v: unknown): v is SectionId => isSectionKey(v) || isCustomSection(v);

// ---- Section hotkeys (a number key that jumps to a section) ---------------------------------

/** The keys a hotkey can use, in keyboard order. */
export const HOTKEY_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;
export type HotkeyDigit = (typeof HOTKEY_DIGITS)[number];
/** Which key jumps to which section. One key per section, and a key belongs to one section. */
export type SectionHotkeys = Partial<Record<SectionId, HotkeyDigit>>;

export const isHotkeyDigit = (v: unknown): v is HotkeyDigit => HOTKEY_DIGITS.some((d) => d === v);

/** A valid hotkey map (a copy of it), or undefined if anything in it is not allowed. */
export function normalizeHotkeys(raw: unknown): SectionHotkeys | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
  const result: SectionHotkeys = {};
  const used = new Set<string>();
  for (const [section, digit] of Object.entries(raw)) {
    if (!isSectionId(section) || !isHotkeyDigit(digit) || used.has(digit)) return undefined;
    used.add(digit);
    result[section] = digit;
  }
  return result;
}

/** The section a key jumps to, if any. */
export function sectionForDigit(hotkeys: SectionHotkeys, digit: HotkeyDigit): SectionId | undefined {
  return (Object.keys(hotkeys) as SectionId[]).find((s) => hotkeys[s] === digit);
}

/**
 * Give `digit` to `section`, or clear its key with null. A key can belong to only one section,
 * so when it was already taken it moves, and `movedFrom` says where it came from.
 */
export function assignHotkey(current: SectionHotkeys, section: SectionId, digit: HotkeyDigit | null): { hotkeys: SectionHotkeys; movedFrom?: SectionId } {
  const hotkeys: SectionHotkeys = { ...current };
  delete hotkeys[section];
  if (digit === null) return { hotkeys };
  const movedFrom = sectionForDigit(hotkeys, digit);
  if (movedFrom) delete hotkeys[movedFrom];
  hotkeys[section] = digit;
  return movedFrom ? { hotkeys, movedFrom } : { hotkeys };
}

// ---- Live state -----------------------------------------------------------------------------

/** Everything a display window needs to draw itself. Never contains private notes. */
export interface DisplayState {
  version: number;
  blank: boolean;
  lyrics: string;
  settings: PresentationSettings;
  /** URL of the background video for the Main display, or null. */
  videoUrl: string | null;
}

/** What the control panel additionally needs to know about the live presentation. */
export interface LiveInfo {
  presentationId: number | null;
  presentationName: string | null;
  slideId: number | null;
  slideIndex: number;
  slideCount: number;
  blank: boolean;
  nextLyrics: string | null;
  notes: string;
  /** Every slide of the live presentation (id + first line), for the "jump to slide" list. */
  slides: { id: number; text: string; section: SlideSection }[];
}

/** How many windows of each kind are currently connected. */
export interface Presence {
  main: number;
  singers: number;
}

export type Role = "control" | "main" | "singers";

// ---- WebSocket protocol ---------------------------------------------------------------------

/** Control panel -> server. Only sockets that connected as "control" may send these. */
export type ClientCommand =
  | { type: "show"; presentationId: number; slideId?: number }
  | { type: "next" }
  | { type: "prev" }
  | { type: "blank"; value?: boolean } // value omitted = toggle
  | { type: "goto"; slideId: number }
  /** Jump to the next slide labelled with this section after the current one, wrapping around. */
  | { type: "section"; section: SectionId };

/** Server -> clients. */
export type ServerMessage =
  | { type: "display"; state: DisplayState }
  | { type: "live"; live: LiveInfo; presence: Presence; display: DisplayState }
  | { type: "hb" }; // heartbeat so clients can detect a dead connection

// ---- REST payloads --------------------------------------------------------------------------

export interface Video {
  id: number;
  name: string;
  size: number;
  mime: string;
  url: string;
  createdAt: string;
  /** How many presentations use this as their Main background (only set in the video list). */
  usedBy?: number;
}

// ---- PPTX import ----------------------------------------------------------------------------

/** Largest .pptx accepted for import. Checked in the browser and again on the server. */
export const MAX_PPTX_MB = 50;

/** One slide found in an uploaded PowerPoint file, shown on the review screen before saving. */
export interface PptxPreviewSlide {
  /** Position in the original file, starting at 1 (matches the slide number in PowerPoint). */
  number: number;
  lyrics: string;
  /** The slide's speaker notes, to be saved as private notes. */
  notes: string;
  /** No text on the slide (e.g. only a picture). Skipped by default on the review screen. */
  empty: boolean;
  /** Marked "hidden" in PowerPoint (not shown in a normal slideshow). */
  hidden: boolean;
}

export interface PptxPreview {
  fileName: string;
  /** The file name without ".pptx", offered as the presentation name. */
  suggestedName: string;
  slides: PptxPreviewSlide[];
}

/** A reviewed slide to be saved. PowerPoint import sends no section. */
export interface ImportSlide {
  lyrics: string;
  notes: string;
  section?: SlideSection;
}

/** What a review screen sends back to create the presentation. */
export interface ImportRequest {
  name: string;
  slides: ImportSlide[];
}
