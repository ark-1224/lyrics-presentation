/**
 * Slide text the server doesn't have yet. It lives outside the edit cards, so leaving edit mode,
 * changing songs or a failed save can't lose what was typed. It lasts as long as the page does.
 */
export interface SlideText {
  lyrics: string;
  notes: string;
}

interface Draft extends SlideText {
  /** The last attempt to save this text failed. */
  failed: boolean;
}

const drafts = new Map<number, Draft>();
/** Deleted slides: a save still on its way must not bring them back as "unsaved". */
const deleted = new Set<number>();
const listeners = new Set<() => void>();

function changed() {
  listeners.forEach((l) => l());
}

export function subscribeDrafts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The slides whose save failed, as "1,2". For useSyncExternalStore: it only changes when that set
 * does, so ordinary typing doesn't redraw the whole panel.
 */
export const failedKey = () => failedDrafts().map(([id]) => id).join(",");

export const getDraft = (slideId: number): Readonly<Draft> | undefined => drafts.get(slideId);

const same = (a: SlideText, b: SlideText) => a.lyrics === b.lyrics && a.notes === b.notes;

/** Remember text that still has to be saved. */
export function keepDraft(slideId: number, { lyrics, notes }: SlideText) {
  if (deleted.has(slideId)) return;
  const old = drafts.get(slideId);
  if (old && same(old, { lyrics, notes })) return;
  drafts.set(slideId, { lyrics, notes, failed: false });
  changed();
}

/** The server now has this text. A newer draft, typed since, is kept. */
export function settleDraft(slideId: number, text: SlideText) {
  const draft = drafts.get(slideId);
  if (!draft || !same(draft, text)) return;
  drafts.delete(slideId);
  changed();
}

export function failDraft(slideId: number, text: SlideText) {
  const draft = drafts.get(slideId);
  if (!draft || !same(draft, text)) return;
  draft.failed = true;
  changed();
}

/** The slide is gone, so there is nothing left to save. */
export function forgetDraft(slideId: number) {
  deleted.add(slideId);
  if (drafts.delete(slideId)) changed();
}

/** Deleted here, so nothing should be sent for it any more. */
export const isForgotten = (slideId: number) => deleted.has(slideId);

export const failedDrafts = (): [number, SlideText][] => [...drafts].filter(([, d]) => d.failed).map(([id, d]) => [id, { lyrics: d.lyrics, notes: d.notes }]);

export const hasDrafts = () => drafts.size > 0;

/** Try every failed save again. */
export async function retryDrafts(save: (slideId: number, text: SlideText) => Promise<void>): Promise<void> {
  for (const [id, text] of failedDrafts()) {
    try {
      await save(id, text);
      settleDraft(id, text);
    } catch {
      return; // still failing: the text stays, and the caller has shown why
    }
  }
}
