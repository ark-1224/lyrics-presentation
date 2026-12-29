import { describe, expect, it } from "vitest";
import { filterSlides, filterSongs, fold, queryWords } from "../client/src/search";

const slides = [
  { lyrics: "First line of the verse, river\nSecond line of the verse" },
  { lyrics: "First line of the chorus\nwith God's light" },
  { lyrics: "" },
];
const numbers = (query: string) => filterSlides(slides, query).map((s) => s.number);

describe("search text", () => {
  it("ignores case, accents, apostrophes, punctuation and line breaks", () => {
    expect(fold("  Señor,\nGOD’S  light! ")).toBe("senor gods light");
    expect(numbers("gods")).toEqual([2]);
    expect(numbers("God's")).toEqual([2]);
    expect(numbers("river second")).toEqual([1]); // words from two different lines
  });

  it("needs every word, in any order", () => {
    expect(numbers("line first")).toEqual([1, 2]);
    expect(numbers("chorus river")).toEqual([]);
  });

  it("shows everything when there is nothing to search for", () => {
    expect(queryWords("  ?! ")).toEqual([]);
    expect(numbers("")).toEqual([1, 2, 3]);
    expect(numbers("   ")).toEqual([1, 2, 3]);
  });

  it("keeps each slide's number in the song", () => {
    expect(numbers("chorus")).toEqual([2]);
  });

  it("filters songs by name", () => {
    const songs = [{ name: "Sample Morning Song" }, { name: "Example Evening Hymn" }];
    expect(filterSongs(songs, "song sample")).toEqual([songs[0]]);
    expect(filterSongs(songs, "EVEN")).toEqual([songs[1]]);
    expect(filterSongs(songs, "")).toEqual(songs);
    expect(filterSongs(songs, "zzz")).toEqual([]);
  });
});
