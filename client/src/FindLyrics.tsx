import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { api } from "./api";
import type { Presentation, Slide } from "./api";
import { mergeWithNext, renameInReview, slidesToSave, splitLyrics, splitSlide, webSearchUrl } from "./lyricsReview";
import type { ReviewSlide } from "./lyricsReview";
import { SectionPicker } from "./SectionPicker";
import { isTypingTarget } from "./shortcuts";

interface Target {
  id: number;
  name: string;
}

interface ReviewProps {
  initialName: string;
  initialSlides: ReviewSlide[];
  /** The song the slides can be added to, when one is selected. */
  target: Target | null;
  onClose: () => void;
  /** Both throw an Error with a readable message on failure. */
  onCreate: (name: string, slides: ReturnType<typeof slidesToSave>) => Promise<void>;
  onAdd: (target: Target, slides: ReturnType<typeof slidesToSave>) => Promise<void>;
}

/** The review step: split, merge, edit and label the slides before anything is saved. */
function ReviewDialog({ initialName, initialSlides, target, onClose, onCreate, onAdd }: ReviewProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const boxes = useRef(new Map<number, HTMLTextAreaElement>());
  const nextId = useRef(initialSlides.length + 1);
  const [name, setName] = useState(initialName);
  const [slides, setSlides] = useState(initialSlides);
  /** The slide whose Split had nowhere to break. */
  const [stuck, setStuck] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const ready = slidesToSave(slides);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  function split(id: number) {
    const next = splitSlide(slides, id, boxes.current.get(id)?.selectionStart ?? 0, nextId.current);
    if (!next) return setStuck(id);
    nextId.current += 1;
    setStuck(null);
    setSlides(next);
  }

  async function save(action: () => Promise<void>) {
    setSaving(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the slides.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="import-dialog review-dialog"
      aria-labelledby="review-title"
      tabIndex={-1}
      onClose={onClose}
      onCancel={(e) => saving && e.preventDefault()}
      onKeyDown={(e) => {
        // Esc leaves a text box; only a second Esc closes the review and drops its edits.
        if (e.key !== "Escape" || !isTypingTarget(e.target as HTMLElement)) return;
        e.preventDefault();
        ref.current?.focus();
      }}
    >
      <div className="import-head">
        <h2 id="review-title">Review slides</h2>
        <span className="muted" role="status">
          {ready.length} slide{ready.length === 1 ? "" : "s"}
        </span>
      </div>
      <p className="muted import-note">Split at blank lines. Put the cursor where a slide should break, then press Split.</p>

      <label className="field import-name">
        <span>Song name</span>
        <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
      </label>

      <ol className="import-rows review-grid">
        {slides.map((s, i) => (
          <li key={s.id}>
            <div className="review-head">
              <strong>{i + 1}</strong>
              <SectionPicker
                section={s.section}
                slideNumber={i + 1}
                sharedBy={slides.filter((o) => o.section === s.section).length}
                onSet={(section) => setSlides((all) => all.map((o) => (o.id === s.id ? { ...o, section } : o)))}
                onRename={(from, to) => setSlides((all) => renameInReview(all, from, to))}
              />
              <span className="review-actions">
                <button type="button" className="sm" aria-label={`Split slide ${i + 1}`} onClick={() => split(s.id)}>
                  Split
                </button>
                <button
                  type="button"
                  className="sm"
                  aria-label={`Merge slide ${i + 1} with the next`}
                  disabled={i === slides.length - 1}
                  onClick={() => {
                    setStuck(null);
                    setSlides(mergeWithNext(slides, s.id));
                  }}
                >
                  Merge with next
                </button>
              </span>
            </div>
            <textarea
              ref={(el) => {
                if (el) boxes.current.set(s.id, el);
                else boxes.current.delete(s.id);
              }}
              value={s.lyrics}
              rows={Math.max(3, Math.min(s.lyrics.split("\n").length + 1, 8))}
              aria-label={`Text of slide ${i + 1}`}
              placeholder="(empty: this slide won't be saved)"
              onChange={(e) => setSlides((all) => all.map((o) => (o.id === s.id ? { ...o, lyrics: e.target.value } : o)))}
            />
            {stuck === s.id && (
              <p className="muted" role="alert">
                Put the cursor where this slide should break, then press Split.
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="import-foot">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="button" onClick={() => ref.current?.close()} disabled={saving}>
          Cancel
        </button>
        {target && (
          <button type="button" className="review-add" disabled={saving || ready.length === 0} onClick={() => void save(() => onAdd(target, ready))}>
            Add to “{target.name}”
          </button>
        )}
        <button type="button" className="primary" disabled={saving || ready.length === 0 || name.trim() === ""} onClick={() => void save(() => onCreate(name.trim(), ready))}>
          {saving ? "Saving…" : "Create new song"}
        </button>
      </div>
    </dialog>
  );
}

/**
 * Find lyrics: `panel` goes in the dock, and `dialog` (render it once, outside the dock) is the
 * review step. What was typed and pasted lives here, so closing the dock doesn't lose it.
 */
export function useFindLyrics({
  target,
  onCreated,
  onAdded,
}: {
  target: Target | null;
  onCreated: (p: Presentation) => void | Promise<void>;
  onAdded: (presentationId: number, slides: Slide[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [paste, setPaste] = useState("");
  const [review, setReview] = useState<{ name: string; slides: ReviewSlide[] } | null>(null);

  function searchWeb(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) window.open(webSearchUrl(query), "_blank", "noopener,noreferrer");
  }

  function startReview() {
    const slides = splitLyrics(paste).map((s, i) => ({ ...s, id: i + 1 }));
    if (slides.length) setReview({ name: query.trim().slice(0, 200) || "Untitled song", slides });
  }

  /** The slides are saved: empty the boxes for the next song. */
  function saved() {
    setReview(null);
    setPaste("");
    setQuery("");
  }

  const panel = (
    <div className="find">
      <form className="find-search" role="search" onSubmit={searchWeb}>
        <input
          type="search"
          data-search="lyrics"
          value={query}
          aria-label="Search lyrics by title or artist"
          placeholder="Song title or artist"
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" disabled={!query.trim()}>
          Search the web (new tab)
        </button>
        <p className="muted">Copy the lyrics from the page you find, then paste them into the box.</p>
      </form>
      <div className="find-paste">
        <textarea
          value={paste}
          aria-label="Pasted lyrics"
          placeholder="Paste lyrics here. Leave a blank line between slides."
          onChange={(e) => setPaste(e.target.value)}
        />
        <button type="button" className="primary" disabled={!paste.trim()} onClick={startReview}>
          Review slides
        </button>
      </div>
    </div>
  );

  const dialog = review && (
    <ReviewDialog
      initialName={review.name}
      initialSlides={review.slides}
      target={target}
      onClose={() => setReview(null)}
      onCreate={async (name, slides) => {
        const created = await api.importPresentation({ name, slides });
        saved();
        await onCreated(created);
      }}
      onAdd={async (to, slides) => {
        const added = await api.addSlides(to.id, slides);
        saved();
        onAdded(to.id, added);
      }}
    />
  );

  return { panel, dialog };
}
