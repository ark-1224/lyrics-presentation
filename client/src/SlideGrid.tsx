import type { Slide } from "./api";
import { sectionClass, sectionLabel } from "./sections";

interface Props {
  /** The slides to draw, each with its number in the song (searching hides some). */
  cards: { slide: Slide; number: number }[];
  /** Is this song the one on the displays? */
  songLive: boolean;
  liveSlideId: number | null;
  /** In a song that isn't live: the slide Go live will start on. */
  selectedSlideId: number | null;
  connected: boolean;
  onPick: (slideId: number) => void;
}

/** The first two lines with words on them: enough to recognise a slide. */
const twoLines = (lyrics: string) => lyrics.split("\n").filter((l) => l.trim()).slice(0, 2);

/** The overview: every slide as a small card. In the live song, one click puts a slide on screen. */
export function SlideGrid({ cards, songLive, liveSlideId, selectedSlideId, connected, onPick }: Props) {
  return (
    <div className="slide-grid">
      {cards.map(({ slide, number }) => {
        const onAir = songLive && slide.id === liveSlideId;
        const selected = !songLive && slide.id === selectedSlideId;
        const lines = twoLines(slide.lyrics);
        return (
          <button
            key={slide.id}
            type="button"
            className={`slide-tile ${sectionClass(slide.section)}${onAir ? " on-air" : ""}${selected ? " selected" : ""}`}
            data-slide={slide.id}
            data-section={slide.section}
            aria-current={onAir ? "true" : undefined}
            aria-pressed={songLive ? undefined : selected}
            aria-disabled={songLive && !connected}
            onClick={() => (!songLive || connected) && onPick(slide.id)}
          >
            <span className="tile-bar">
              <span className="num">{number}</span>
              <span className="tile-section">{sectionLabel(slide.section)}</span>
              {onAir && <span className="badge solid">On screen</span>}
            </span>
            <span className="tile-lines">
              {lines.length ? lines.map((line, i) => <span key={i}>{line}</span>) : <span className="tile-empty">(empty slide)</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
