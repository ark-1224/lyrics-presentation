import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import type { SectionId } from "../../shared/types";
import type { Slide } from "./api";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { filterSlides, queryWords } from "./search";
import { sectionButtons, sectionClass } from "./sections";
import { SlideGrid } from "./SlideGrid";

interface Props {
  name: string;
  slides: Slide[];
  /** Is this song the one on the displays, and which of its slides is showing? */
  songLive: boolean;
  liveSlideId: number | null;
  selectedSlideId: number | null;
  connected: boolean;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  /** Is the "/" shortcut on? */
  slashKey: boolean;
  query: string;
  onQuery: (query: string) => void;
  /** A card was clicked: show it (live song) or select it (any other song). */
  onPick: (slideId: number) => void;
  onGoLive: () => void;
  onAdd: () => void;
  /** The edit view, drawn in place of the cards while editing. */
  editor: ReactNode;
}

/** The selected song: its slides as cards, with search and "scroll to" buttons, or in edit mode. */
export function SlidesTab({ name, slides, songLive, liveSlideId, selectedSlideId, connected, editing, onEditing, slashKey, query, onQuery, onPick, onGoLive, onAdd, editor }: Props) {
  const box = useRef<HTMLDivElement>(null);
  /** The live slide, while it is scrolled out of view. */
  const [awayId, setAwayId] = useState<number | null>(null);

  const searching = !editing && queryWords(query).length > 0;
  const cards = filterSlides(slides, searching ? query : "");
  const liveNumber = songLive ? slides.findIndex((s) => s.id === liveSlideId) + 1 : 0;
  // Only over the cards: in edit mode the button would sit on top of the text boxes.
  const shown = songLive && !editing && !searching && liveSlideId !== null;

  const slideEl = (id: number) => box.current?.querySelector<HTMLElement>(`[data-slide="${id}"]`);

  // Notice when the slide on screen is scrolled out of view.
  useEffect(() => {
    const el = shown ? box.current?.querySelector<HTMLElement>(`[data-slide="${liveSlideId}"]`) : null;
    if (!el) return;
    const observer = new IntersectionObserver((entries) => setAwayId(entries.at(-1)!.intersectionRatio < 0.6 ? liveSlideId : null), {
      root: box.current,
      threshold: [0, 0.6, 1],
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, liveSlideId, editing, slides.length]);

  /** Move the view so this element is at the top. Never touches the screens. */
  function scrollTo(el: HTMLElement) {
    const view = box.current!;
    view.scrollTop += el.getBoundingClientRect().top - view.getBoundingClientRect().top - 4;
  }

  /** Scroll to the next slide of a section below the top of the view, or back to its first. */
  function scrollToSection(section: SectionId) {
    if (searching) flushSync(() => onQuery(""));
    const view = box.current;
    if (!view) return;
    const top = view.getBoundingClientRect().top;
    const matches = [...view.querySelectorAll<HTMLElement>("[data-section]")].filter((el) => el.dataset.section === section);
    const next = matches.find((el) => el.getBoundingClientRect().top - top > 8) ?? matches[0];
    if (next) scrollTo(next);
  }

  const sections = sectionButtons(slides);

  return (
    <section className="slides-tab" aria-label={`Slides in ${name}`}>
      <div className="slides-head">
        <div className="slides-title">
          <p className="kicker">{songLive ? "Selected song (also live)" : "Selected song"}</p>
          <h2>{name}</h2>
        </div>
        {!songLive && (
          <button type="button" className="primary" onClick={onGoLive} disabled={!connected} title="Put this song on the displays">
            Go live
          </button>
        )}
        <button type="button" onClick={onAdd}>
          <Icon name="plus" />
          Add slide
        </button>
        <button type="button" className={editing ? "on" : ""} aria-pressed={editing} onClick={() => onEditing(!editing)}>
          {editing ? "Done editing" : "Edit"}
        </button>
      </div>

      {!songLive && <p className="slides-note">Not on screen. Clicking a slide only selects it.</p>}

      {!editing && (
        <input
          type="search"
          data-search="slides"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={`Find a slide by any words${slashKey ? " (press /)" : ""}`}
          aria-label="Find a slide by its words"
        />
      )}

      {sections.length > 0 && (
        <div className="scroll-to" role="group" aria-label="Scroll to section">
          <span className="muted">Scroll to</span>
          {sections.map((s) => (
            <button key={s.key} type="button" className={`sm tinted ${sectionClass(s.key)}`} onClick={() => scrollToSection(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      )}

      <p className="muted slides-found" role="status">
        {searching ? `${cards.length} of ${slides.length} slides contain "${query.trim()}"` : ""}
      </p>

      <div className="slides-view">
        <div className="slides-scroll" ref={box}>
          {editing ? (
            editor
          ) : slides.length === 0 ? (
            <EmptyState
              title="No slides yet"
              action={
                <button type="button" className="primary" onClick={onAdd}>
                  <Icon name="plus" />
                  Add the first slide
                </button>
              }
            >
              One slide is one screen of lyrics. Add one, then type or paste the words.
            </EmptyState>
          ) : (
            <SlideGrid cards={cards} songLive={songLive} liveSlideId={liveSlideId} selectedSlideId={selectedSlideId} connected={connected} onPick={onPick} />
          )}
        </div>
        {shown && awayId === liveSlideId && (
          <button type="button" className="primary go-current" onClick={() => slideEl(liveSlideId) && scrollTo(slideEl(liveSlideId)!)}>
            Go to current slide ({liveNumber})
          </button>
        )}
      </div>
    </section>
  );
}
