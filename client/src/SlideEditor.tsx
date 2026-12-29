import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CustomSection, SectionId, SlideSection } from "../../shared/types";
import type { Slide } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { failDraft, getDraft, isForgotten, keepDraft, settleDraft } from "./drafts";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { moveBy } from "./order";
import { SectionPicker } from "./SectionPicker";
import { sectionClass } from "./sections";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface CardProps {
  slide: Slide;
  index: number;
  /** How many slides the song has, so the last one can't be moved further down. */
  total: number;
  onMove: (index: number, delta: -1 | 1) => void;
  autoFocus: boolean;
  /** True when this slide is the one on the displays right now. */
  isLive: boolean;
  /** True when this song is on the displays. Only then can a slide be shown from here. */
  songLive: boolean;
  onShow: (slideId: number) => void;
  onSetSection: (slideId: number, section: SlideSection) => void;
  /** How many slides in this song share this slide's section (renaming changes them all). */
  sectionCount: number;
  onRenameSection: (from: CustomSection, to: SectionId) => void;
  onSave: (id: number, patch: { lyrics: string; notes: string }) => Promise<void>;
  onDelete: (slide: Slide) => void;
}

/**
 * One editable slide. Text is kept in local state so typing never waits on the server;
 * it is saved 0.8 s after the last keystroke, on blur, and when the card goes away.
 * Until the server has it, it is also kept as a draft (see drafts.ts).
 */
function SlideCard({ slide, index, total, autoFocus, isLive, songLive, onShow, onMove, onSetSection, sectionCount, onRenameSection, onSave, onDelete }: CardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: slide.id });
  const [lyrics, setLyrics] = useState(() => getDraft(slide.id)?.lyrics ?? slide.lyrics);
  const [notes, setNotes] = useState(() => getDraft(slide.id)?.notes ?? slide.notes);
  const [status, setStatus] = useState<SaveStatus>(() => (getDraft(slide.id)?.failed ? "error" : "idle"));

  const saved = useRef({ lyrics: slide.lyrics, notes: slide.notes });
  // Refs mirror the newest text/flush so blur and unmount handlers never see stale values.
  const latest = useRef({ lyrics, notes });
  useEffect(() => {
    latest.current = { lyrics, notes };
  });

  /** Keep the draft in step with the boxes; true if the server still needs this text. */
  const track = useCallback(
    (text: { lyrics: string; notes: string }) => {
      if (isForgotten(slide.id)) return false; // deleted: its card must not send a last save
      const unsaved = text.lyrics !== saved.current.lyrics || text.notes !== saved.current.notes;
      if (unsaved) keepDraft(slide.id, text);
      else if (getDraft(slide.id)) {
        keepDraft(slide.id, text); // typed back to what is saved: nothing left to keep
        settleDraft(slide.id, text);
      }
      return unsaved;
    },
    [slide.id],
  );

  const flush = useCallback(async () => {
    // Loops so that text typed while a save was on its way is sent too.
    for (let text = { ...latest.current }; track(text); text = { ...latest.current }) {
      setStatus("saving");
      try {
        await onSave(slide.id, text);
      } catch {
        failDraft(slide.id, text);
        setStatus("error");
        return;
      }
      saved.current = text;
      settleDraft(slide.id, text);
      setStatus("saved");
    }
  }, [onSave, slide.id, track]);

  // Debounced autosave.
  useEffect(() => {
    track({ lyrics, notes });
    const t = setTimeout(() => void flush(), 800);
    return () => clearTimeout(t);
  }, [lyrics, notes, flush, track]);

  // Don't lose pending edits when the card unmounts (e.g. switching presentation).
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => void flushRef.current(), []);

  const lineCount = lyrics.split("\n").length;

  return (
    <li
      ref={setNodeRef}
      className={`slide-card ${sectionClass(slide.section)}${isDragging ? " dragging" : ""}${isLive ? " is-live" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-slide={slide.id}
      data-section={slide.section}
    >
      <div className="slide-head">
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="handle ghost icon"
          aria-label={`Drag to reorder slide ${index + 1}`}
          {...attributes}
          {...listeners}
        >
          <Icon name="grip" />
        </button>
        <span className="slide-number" aria-label={`Slide ${index + 1}`}>
          {index + 1}
        </span>
        <SectionPicker
          section={slide.section}
          slideNumber={index + 1}
          sharedBy={sectionCount}
          onSet={(section) => onSetSection(slide.id, section)}
          onRename={onRenameSection}
        />
        <span className="slide-head-spacer" />
        <span className={`save-status ${status}`} aria-live="polite" title={status === "error" ? "Edit the text again to retry." : undefined}>
          {status === "saving" && "Saving…"}
          {status === "saved" && "Saved"}
          {status === "error" && "Not saved"}
        </span>
        {isLive && <span className="badge solid">On screen</span>}
        {songLive && !isLive && (
          <button type="button" className="sm show-btn" onClick={() => onShow(slide.id)} title="Put this slide on the displays" aria-label={`Show slide ${index + 1}`}>
            <Icon name="play" />
            Show
          </button>
        )}
        <button type="button" className="sm icon" aria-label={`Move slide ${index + 1} up`} aria-disabled={index === 0} onClick={() => onMove(index, -1)}>
          ↑
        </button>
        <button type="button" className="sm icon" aria-label={`Move slide ${index + 1} down`} aria-disabled={index === total - 1} onClick={() => onMove(index, 1)}>
          ↓
        </button>
        {/* Pass the current (possibly unsaved) text so the parent can skip confirming empty slides. */}
        <button type="button" className="sm danger-text" aria-label={`Delete slide ${index + 1}`} onClick={() => onDelete({ ...slide, lyrics, notes })}>
          Delete
        </button>
      </div>
      <textarea
        className="lyrics"
        value={lyrics}
        rows={Math.max(3, Math.min(lineCount + 1, 14))}
        placeholder="Lyrics for this slide (one slide = one screen of text)"
        aria-label={`Lyrics for slide ${index + 1}`}
        autoFocus={autoFocus}
        onChange={(e) => setLyrics(e.target.value)}
        onBlur={() => void flush()}
      />
      <textarea
        className="notes"
        value={notes}
        rows={notes.includes("\n") ? 3 : 1}
        placeholder="Private notes (never shown on the displays)"
        aria-label={`Private notes for slide ${index + 1}`}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => void flush()}
      />
    </li>
  );
}

interface Props {
  slides: Slide[];
  focusSlideId: number | null;
  /** Is this song the one on the displays, and which of its slides is showing? */
  songLive: boolean;
  liveSlideId: number | null;
  onShow: (slideId: number) => void;
  onSetSection: (slideId: number, section: SlideSection) => void;
  onRenameSection: (from: CustomSection, to: SectionId) => void;
  onAdd: () => Promise<void>;
  onSave: (id: number, patch: { lyrics: string; notes: string }) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onReorder: (slideIds: number[]) => Promise<void>;
}

/** Edit mode: every slide of the song as a form, with add, drag-reorder and delete. */
export function SlideEditor({ slides, focusSlideId, songLive, liveSlideId, onShow, onSetSection, onRenameSection, onAdd, onSave, onDelete, onReorder }: Props) {
  const [deleting, setDeleting] = useState<Slide | null>(null);
  const list = useRef<HTMLOListElement>(null);
  /** The slide just moved with a button, to be kept in view. */
  const moved = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (moved.current === null) return;
    list.current?.querySelector(`[data-slide="${moved.current}"]`)?.scrollIntoView({ block: "nearest" });
    moved.current = null;
  }, [slides]);
  const sensors = useSensors(
    // A small drag distance stops a normal click on the handle from starting a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = slides.map((s) => s.id);
    const from = ids.indexOf(Number(active.id));
    const to = ids.indexOf(Number(over.id));
    if (from < 0 || to < 0) return;
    void onReorder(arrayMove(ids, from, to));
  }

  function move(index: number, delta: -1 | 1) {
    const next = moveBy(
      slides.map((s) => s.id),
      index,
      delta,
    );
    if (!next) return;
    moved.current = slides[index]!.id;
    void onReorder(next);
  }

  function requestDelete(slide: Slide) {
    if (!slide.lyrics.trim() && !slide.notes.trim()) void onDelete(slide.id);
    else setDeleting(slide);
  }

  return (
    <div className="editor">
      {slides.length === 0 && (
        <EmptyState
          title="No slides yet"
          action={
            <button type="button" className="primary" onClick={() => void onAdd()}>
              <Icon name="plus" />
              Add the first slide
            </button>
          }
        >
          One slide is one screen of lyrics. Add one, then type or paste the words.
        </EmptyState>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ol className="slides" ref={list}>
            {slides.map((slide, i) => (
              <SlideCard
                key={slide.id}
                slide={slide}
                index={i}
                total={slides.length}
                onMove={move}
                autoFocus={slide.id === focusSlideId}
                isLive={songLive && slide.id === liveSlideId}
                songLive={songLive}
                onShow={onShow}
                onSetSection={onSetSection}
                sectionCount={slides.filter((s) => s.section === slide.section).length}
                onRenameSection={onRenameSection}
                onSave={onSave}
                onDelete={requestDelete}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      {slides.length > 0 && (
        <button type="button" className="add-bottom" onClick={() => void onAdd()}>
          <Icon name="plus" />
          Add slide
        </button>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete slide?"
          message="This slide and its notes will be permanently deleted."
          confirmLabel="Delete slide"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const target = deleting;
            setDeleting(null);
            void onDelete(target.id);
          }}
        />
      )}
    </div>
  );
}
