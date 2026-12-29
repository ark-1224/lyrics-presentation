// Finding a song by its name, or a slide by its words. Pure, so it is easy to test.

/** Text as search compares it: lower case, no accents or punctuation, one space between words. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "") // "God's", "God’s" and "gods" are the same word
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The words typed. Empty when there is nothing to search for (blank, or only punctuation). */
export const queryWords = (query: string): string[] => fold(query).split(" ").filter(Boolean);

/** A test for "does this text have every typed word, in any order?". No words matches everything. */
export function matcher(query: string): (text: string) => boolean {
  const words = queryWords(query);
  return (text) => {
    if (words.length === 0) return true;
    const folded = fold(text);
    return words.every((w) => folded.includes(w));
  };
}

/** The songs whose name has every typed word. */
export function filterSongs<T extends { name: string }>(songs: T[], query: string): T[] {
  const matches = matcher(query);
  return songs.filter((s) => matches(s.name));
}

/** The slides whose lyrics have every typed word, each with its number in the song (from 1). */
export function filterSlides<T extends { lyrics: string }>(slides: T[], query: string): { slide: T; number: number }[] {
  const matches = matcher(query);
  return slides.map((slide, i) => ({ slide, number: i + 1 })).filter(({ slide }) => matches(slide.lyrics));
}
