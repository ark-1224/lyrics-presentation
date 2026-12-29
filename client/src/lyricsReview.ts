// Turning pasted lyrics into slides. Pure functions, so they are easy to test.
import { SECTIONS } from "../../shared/types";
import type { CustomSection, SectionId, SlideSection } from "../../shared/types";

export interface NewSlide {
  lyrics: string;
  section: SlideSection;
}

/** A slide in the review step. The id stays with it through splits and merges. */
export interface ReviewSlide extends NewSlide {
  id: number;
}

/**
 * The section a line names, when the line is nothing but that name: "Chorus", "Verse 2:", "[Bridge]".
 * Lyrics sites put these above a section, and they shouldn't be shown on screen.
 */
function sectionOfLabel(line: string): SlideSection {
  const match = /^[[(]?\s*(intro|verse|pre[- ]?chorus|chorus|bridge|tag|outro)(\s+\d+)?\s*[\])]?\s*:?$/i.exec(line.trim());
  if (!match) return "";
  const name = match[1]!.toLowerCase().replace(/^pre ?c/, "pre-c");
  return SECTIONS.find((s) => s.key === name)?.key ?? "";
}

/** One slide per block of text between blank lines, with a section label line read as the section. */
export function splitLyrics(text: string): NewSlide[] {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n(?:\s*\n)+/)
    .map((block) => block.trim())
    .filter(Boolean);

  const slides: NewSlide[] = [];
  let waiting: { line: string; section: SlideSection } | null = null; // a label on its own, before a blank line
  // A label with no words under it is kept as it was typed, so nothing pasted disappears.
  const keepWaiting = () => {
    if (waiting) slides.push({ lyrics: waiting.line, section: waiting.section });
    waiting = null;
  };

  for (const block of blocks) {
    const [first = "", ...rest] = block.split("\n").map((line) => line.trimEnd());
    const label = sectionOfLabel(first);
    const lyrics = (label ? rest : [first, ...rest]).join("\n").trim();
    if (!lyrics) {
      keepWaiting();
      waiting = { line: first, section: label };
      continue;
    }
    if (label) keepWaiting();
    slides.push({ lyrics, section: label || waiting?.section || "" });
    waiting = null;
  }
  keepWaiting();
  return slides;
}

/**
 * Break a slide where the cursor is. With the cursor at either end (or never placed) it breaks
 * halfway down the lines. Returns null when there is nothing to break.
 */
export function splitSlide(slides: ReviewSlide[], id: number, cursor: number, newId: number): ReviewSlide[] | null {
  const index = slides.findIndex((s) => s.id === id);
  const slide = slides[index];
  if (!slide) return null;
  let first = slide.lyrics.slice(0, cursor).trim();
  let second = slide.lyrics.slice(cursor).trim();
  if (!first || !second) {
    const lines = slide.lyrics.trim().split("\n");
    if (lines.length < 2) return null;
    const half = Math.ceil(lines.length / 2);
    first = lines.slice(0, half).join("\n").trim();
    second = lines.slice(half).join("\n").trim();
  }
  if (!first || !second) return null;
  return [...slides.slice(0, index), { ...slide, lyrics: first }, { id: newId, lyrics: second, section: slide.section }, ...slides.slice(index + 1)];
}

/** Join a slide with the one after it. The first one's section wins, unless it has none. */
export function mergeWithNext(slides: ReviewSlide[], id: number): ReviewSlide[] {
  const index = slides.findIndex((s) => s.id === id);
  const slide = slides[index];
  const next = slides[index + 1];
  if (!slide || !next) return slides;
  const lyrics = [slide.lyrics.trim(), next.lyrics.trim()].filter(Boolean).join("\n");
  return [...slides.slice(0, index), { id: slide.id, lyrics, section: slide.section || next.section }, ...slides.slice(index + 2)];
}

/** Give every slide that carries a custom section its new name. */
export function renameInReview(slides: ReviewSlide[], from: CustomSection, to: SectionId): ReviewSlide[] {
  return slides.map((s) => (s.section === from ? { ...s, section: to } : s));
}

/** What gets saved: a slide emptied during review is left out. */
export function slidesToSave(slides: ReviewSlide[]): (NewSlide & { notes: string })[] {
  return slides.filter((s) => s.lyrics.trim() !== "").map((s) => ({ lyrics: s.lyrics.trim(), notes: "", section: s.section }));
}

/** A web search for the words of a song, opened in its own tab. */
export function webSearchUrl(query: string): string {
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${query.trim()} lyrics`)}`;
}
