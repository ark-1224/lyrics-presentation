import { Router } from "express";
import { normalizeHotkeys } from "../../shared/types.js";
import type { Repo } from "../repo.js";

/** Which number key jumps to which song section. Saved once for the whole app, so every browser agrees. */
export function hotkeyRoutes(repo: Repo): Router {
  const r = Router();

  r.get("/hotkeys", (_req, res) => {
    res.json({ hotkeys: repo.getHotkeys() });
  });

  // Replaces the whole map: {"hotkeys": {"intro": "1", "custom:Refrain": "2"}}
  r.put("/hotkeys", (req, res) => {
    const hotkeys = normalizeHotkeys(req.body?.hotkeys);
    if (!hotkeys) return void res.status(400).json({ error: "Each section needs its own key, from 0 to 9." });
    repo.setHotkeys(hotkeys);
    res.json({ hotkeys });
  });

  return r;
}
