import { describe, expect, it } from "vitest";
import { failDraft, failedDrafts, forgetDraft, getDraft, hasDrafts, isForgotten, keepDraft, retryDrafts, settleDraft } from "../client/src/drafts";
import { moveBy, usageCount } from "../client/src/order";

const text = (lyrics: string) => ({ lyrics, notes: "" });

describe("unsaved slide text", () => {
  it("is kept when a save fails, and dropped once the server has it", async () => {
    keepDraft(1, text("new words"));
    failDraft(1, text("new words"));
    expect(failedDrafts()).toEqual([[1, text("new words")]]);

    await retryDrafts(async () => {
      throw new Error("offline");
    });
    expect(getDraft(1)?.lyrics).toBe("new words");

    const sent: number[] = [];
    await retryDrafts(async (id) => void sent.push(id));
    expect(sent).toEqual([1]);
    expect(getDraft(1)).toBeUndefined();
    expect(hasDrafts()).toBe(false);
  });

  it("keeps newer text when an older save comes back", () => {
    keepDraft(2, text("first"));
    keepDraft(2, text("second"));
    settleDraft(2, text("first"));
    failDraft(2, text("first"));
    expect(getDraft(2)).toMatchObject({ lyrics: "second", failed: false });
    settleDraft(2, text("second"));
    expect(hasDrafts()).toBe(false);
  });

  it("forgets a deleted slide, even if a late save tries to keep it", () => {
    keepDraft(3, text("words"));
    forgetDraft(3);
    keepDraft(3, text("words"));
    expect(hasDrafts()).toBe(false);
    expect(isForgotten(3)).toBe(true);
  });
});

describe("moving a slide up or down", () => {
  it("swaps with its neighbour and stops at both ends", () => {
    expect(moveBy([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(moveBy([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    expect(moveBy([1, 2, 3], 0, -1)).toBeNull();
    expect(moveBy([1, 2, 3], 2, 1)).toBeNull();
  });
});

describe("how many songs use a video", () => {
  it("counts the songs that have it as their background", () => {
    const songs = [{ videoId: 1 }, { videoId: null }, { videoId: 1 }, { videoId: 2 }];
    expect(usageCount(songs, 1)).toBe(2);
    expect(usageCount(songs, 3)).toBe(0);
  });
});
