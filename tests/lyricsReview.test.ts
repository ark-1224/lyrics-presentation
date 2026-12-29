import { describe, expect, it } from "vitest";
import { mergeWithNext, renameInReview, slidesToSave, splitLyrics, splitSlide, webSearchUrl } from "../client/src/lyricsReview.js";
import type { ReviewSlide } from "../client/src/lyricsReview.js";

const slide = (id: number, lyrics: string, section: ReviewSlide["section"] = ""): ReviewSlide => ({ id, lyrics, section });

describe("splitLyrics", () => {
  it("makes one slide per block between blank lines", () => {
    expect(splitLyrics("Line one\nLine two\n\nLine three\n\n\n\nLine four\n")).toEqual([
      { lyrics: "Line one\nLine two", section: "" },
      { lyrics: "Line three", section: "" },
      { lyrics: "Line four", section: "" },
    ]);
  });

  it("copes with Windows line endings and blank lines that hold spaces", () => {
    expect(splitLyrics("One\r\nTwo\r\n \t\r\nThree\r\n\u00a0\r\nFour").map((s) => s.lyrics)).toEqual(["One\nTwo", "Three", "Four"]);
  });

  it("gives nothing for empty text", () => {
    expect(splitLyrics("")).toEqual([]);
    expect(splitLyrics("  \n\n \n")).toEqual([]);
  });

  it("reads a label line as the section and keeps it off the slide", () => {
    expect(splitLyrics("Verse 1\nPlaceholder a\n\n[Chorus]\nPlaceholder b\n\nPRE CHORUS:\nPlaceholder c\n\n(Bridge)\nPlaceholder d")).toEqual([
      { lyrics: "Placeholder a", section: "verse" },
      { lyrics: "Placeholder b", section: "chorus" },
      { lyrics: "Placeholder c", section: "pre-chorus" },
      { lyrics: "Placeholder d", section: "bridge" },
    ]);
  });

  it("applies a label that stands alone to the block after it", () => {
    expect(splitLyrics("Chorus\n\nPlaceholder a\n\nPlaceholder b")).toEqual([
      { lyrics: "Placeholder a", section: "chorus" },
      { lyrics: "Placeholder b", section: "" },
    ]);
  });

  it("keeps a label with no words under it, so nothing pasted disappears", () => {
    expect(splitLyrics("Chorus\n\nVerse 2\nPlaceholder a\n\nOutro")).toEqual([
      { lyrics: "Chorus", section: "chorus" },
      { lyrics: "Placeholder a", section: "verse" },
      { lyrics: "Outro", section: "outro" },
    ]);
  });

  it("leaves lines that only mention a section as words", () => {
    expect(splitLyrics("Chorus of the placeholder morning\nsecond line")).toEqual([
      { lyrics: "Chorus of the placeholder morning\nsecond line", section: "" },
    ]);
  });
});

describe("splitSlide", () => {
  const rows = [slide(1, "First line\nSecond line", "verse"), slide(2, "Other")];

  it("breaks at the cursor, and both halves keep the section", () => {
    expect(splitSlide(rows, 1, "First line\n".length, 3)).toEqual([slide(1, "First line", "verse"), slide(3, "Second line", "verse"), slide(2, "Other")]);
  });

  it("breaks halfway down the lines when the cursor is at an end", () => {
    const four = [slide(1, "a\nb\nc\nd\ne")];
    for (const cursor of [0, 9]) expect(splitSlide(four, 1, cursor, 2)?.map((s) => s.lyrics)).toEqual(["a\nb\nc", "d\ne"]);
  });

  it("can break a single line at the cursor", () => {
    expect(splitSlide([slide(1, "left right")], 1, 4, 2)?.map((s) => s.lyrics)).toEqual(["left", "right"]);
  });

  it("returns null when there is nothing to break", () => {
    expect(splitSlide(rows, 2, 0, 3)).toBeNull();
    expect(splitSlide([slide(1, "")], 1, 0, 2)).toBeNull();
    expect(splitSlide(rows, 99, 2, 3)).toBeNull();
  });
});

describe("mergeWithNext", () => {
  it("joins the two, keeping the first section", () => {
    expect(mergeWithNext([slide(1, "a", "verse"), slide(2, "b", "chorus"), slide(3, "c")], 1)).toEqual([slide(1, "a\nb", "verse"), slide(3, "c")]);
  });

  it("takes the second section when the first has none", () => {
    expect(mergeWithNext([slide(1, "a"), slide(2, "b", "chorus")], 1)).toEqual([slide(1, "a\nb", "chorus")]);
  });

  it("does nothing on the last slide", () => {
    const rows = [slide(1, "a")];
    expect(mergeWithNext(rows, 1)).toBe(rows);
  });
});

describe("saving reviewed slides", () => {
  it("renames a custom section on every slide that carries it", () => {
    const rows = [slide(1, "a", "custom:Refrain"), slide(2, "b", "verse"), slide(3, "c", "custom:Refrain")];
    expect(renameInReview(rows, "custom:Refrain", "custom:Hook").map((s) => s.section)).toEqual(["custom:Hook", "verse", "custom:Hook"]);
  });

  it("leaves out slides emptied during review", () => {
    expect(slidesToSave([slide(1, " a \n", "tag"), slide(2, "  ")])).toEqual([{ lyrics: "a", notes: "", section: "tag" }]);
  });

  it("builds a web search address", () => {
    expect(webSearchUrl("  Sample & Song ")).toBe("https://duckduckgo.com/?q=Sample%20%26%20Song%20lyrics");
  });
});
