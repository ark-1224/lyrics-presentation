import request from "supertest";
import { describe, expect, it } from "vitest";
import { HOTKEY_DIGITS, assignHotkey, normalizeHotkeys, sectionForDigit } from "../shared/types.js";
import { digitFor } from "../client/src/shortcuts.js";
import { makeTestApp } from "./helpers.js";

describe("hotkey helpers", () => {
  it("accepts a valid map and refuses anything else", () => {
    expect(normalizeHotkeys({})).toEqual({});
    expect(normalizeHotkeys({ intro: "1", "custom:Refrain": "0" })).toEqual({ intro: "1", "custom:Refrain": "0" });
    for (const bad of [null, [], "intro", 5, { intro: "10" }, { intro: "a" }, { intro: 1 }, { nonsense: "1" }, { "custom:": "1" }, { intro: "1", verse: "1" }]) {
      expect(normalizeHotkeys(bad), JSON.stringify(bad)).toBeUndefined();
    }
  });

  it("looks up the section for a key", () => {
    expect(sectionForDigit({ chorus: "3" }, "3")).toBe("chorus");
    expect(sectionForDigit({ chorus: "3" }, "4")).toBeUndefined();
  });

  it("moves a key when another section already has it, and can clear one", () => {
    const first = assignHotkey({}, "intro", "1");
    expect(first).toEqual({ hotkeys: { intro: "1" } });
    const moved = assignHotkey(first.hotkeys, "verse", "1");
    expect(moved).toEqual({ hotkeys: { verse: "1" }, movedFrom: "intro" });
    expect(assignHotkey(moved.hotkeys, "verse", "2").hotkeys).toEqual({ verse: "2" }); // changing a section's own key
    expect(assignHotkey(moved.hotkeys, "verse", null).hotkeys).toEqual({});
    expect(HOTKEY_DIGITS).toHaveLength(10);
  });
});

describe("hotkey keys", () => {
  it("accepts a plain number key only", () => {
    for (const key of HOTKEY_DIGITS) expect(digitFor({ key })).toBe(key);
    expect(digitFor({ key: "a" })).toBeNull();
    expect(digitFor({ key: "12" })).toBeNull();
    expect(digitFor({ key: "1", ctrlKey: true })).toBeNull(); // browser tab switching
    expect(digitFor({ key: "1", altKey: true })).toBeNull();
    expect(digitFor({ key: "1", metaKey: true })).toBeNull();
    expect(digitFor({ key: "1", repeat: true })).toBeNull();
  });

  it("stays out of the way while typing", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) expect(digitFor({ key: "1", target: { tagName } })).toBeNull();
    expect(digitFor({ key: "1", target: { tagName: "BUTTON" } })).toBe("1");
  });
});

describe("hotkeys API", () => {
  it("starts empty, saves, and returns what was saved", async () => {
    const { app } = makeTestApp();
    expect((await request(app).get("/api/hotkeys")).body).toEqual({ hotkeys: {} });

    const saved = await request(app).put("/api/hotkeys").send({ hotkeys: { intro: "1", chorus: "2", "custom:Last verse": "3" } });
    expect(saved.status).toBe(200);
    expect(saved.body.hotkeys).toEqual({ intro: "1", chorus: "2", "custom:Last verse": "3" });
    expect((await request(app).get("/api/hotkeys")).body.hotkeys).toEqual({ intro: "1", chorus: "2", "custom:Last verse": "3" });

    // The whole map is replaced, so clearing is just saving a smaller map.
    await request(app).put("/api/hotkeys").send({ hotkeys: { verse: "9" } });
    expect((await request(app).get("/api/hotkeys")).body.hotkeys).toEqual({ verse: "9" });
    await request(app).put("/api/hotkeys").send({ hotkeys: {} });
    expect((await request(app).get("/api/hotkeys")).body.hotkeys).toEqual({});
  });

  it("is shared: a second reader sees the same keys", async () => {
    const { app } = makeTestApp();
    await request(app).put("/api/hotkeys").send({ hotkeys: { bridge: "4" } });
    expect((await request(app).get("/api/hotkeys")).body.hotkeys).toEqual({ bridge: "4" });
  });

  it("rejects bad maps and keeps what was there", async () => {
    const { app } = makeTestApp();
    await request(app).put("/api/hotkeys").send({ hotkeys: { intro: "1" } });
    const bad = [{ hotkeys: { intro: "1", verse: "1" } }, { hotkeys: { intro: "11" } }, { hotkeys: { refrain: "1" } }, { hotkeys: [] }, { hotkeys: "intro" }, {}, { hotkeys: null }];
    for (const body of bad) {
      const res = await request(app).put("/api/hotkeys").send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    expect((await request(app).get("/api/hotkeys")).body.hotkeys).toEqual({ intro: "1" });
  });

  it("ignores damaged stored data instead of failing", async () => {
    const { app, repo } = makeTestApp();
    repo.setKv("hotkeys", "{not json");
    expect((await request(app).get("/api/hotkeys")).body).toEqual({ hotkeys: {} });
    repo.setKv("hotkeys", JSON.stringify({ intro: "1", verse: "1" })); // two sections on one key
    expect((await request(app).get("/api/hotkeys")).body).toEqual({ hotkeys: {} });
  });

  it("requires the password when one is set", async () => {
    const { app } = makeTestApp({ appPassword: "secret" });
    expect((await request(app).get("/api/hotkeys")).status).toBe(401);
    expect((await request(app).put("/api/hotkeys").send({ hotkeys: {} })).status).toBe(401);
  });
});
