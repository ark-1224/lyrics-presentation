import type { ClientCommand, DisplayState, LiveInfo, Presence, SectionHotkeys } from "../../shared/types";
import { DisplayView } from "./DisplayView";
import { Icon } from "./Icon";
import { sectionButtons, sectionClass } from "./sections";

interface Props {
  live: LiveInfo | null;
  display: DisplayState | null;
  /** Is the control panel's own connection to the server up? */
  connected: boolean;
  send: (cmd: ClientCommand) => void;
  /** Number keys assigned to sections, shown on the section buttons. */
  hotkeys: SectionHotkeys;
  /** Is the B shortcut on? */
  blankKey: boolean;
  /** A short message, e.g. when a hotkey has nothing to jump to. */
  notice: string;
}

/** on = connected; off = not connected; unknown = we can't tell because our own connection is down. */
function StatusChip({ name, state }: { name: string; state: "on" | "off" | "unknown" }) {
  const text = state === "on" ? "connected" : state === "off" ? "not connected" : "unknown";
  return (
    <span className={`status-chip ${state}`}>
      <span className="dot" aria-hidden />
      <span>
        {name}
        <span className="status-word"> display</span>: {text}
      </span>
    </span>
  );
}

/** Which display windows are open. Shown in the toolbar, since it only matters at set-up time. */
export function DisplayStatus({ presence, connected }: { presence: Presence; connected: boolean }) {
  return (
    <div className="display-status" role="group" aria-label="Display windows">
      <StatusChip name="Main" state={!connected ? "unknown" : presence.main > 0 ? "on" : "off"} />
      <StatusChip name="Singers" state={!connected ? "unknown" : presence.singers > 0 ? "on" : "off"} />
    </div>
  );
}

const firstLine = (text: string) => text.split("\n").find((l) => l.trim()) ?? "";

/**
 * One button per song section (Verse, Chorus, Bridge...) used in the live song.
 * Pressing one jumps to the next slide with that label after the current slide, then wraps around,
 * so repeated presses walk through a repeating chorus. The button for the section on screen is marked.
 */
function SectionButtons({ live, enabled, hotkeys, send }: { live: LiveInfo; enabled: boolean; hotkeys: SectionHotkeys; send: (cmd: ClientCommand) => void }) {
  const buttons = sectionButtons(live.slides);
  const current = live.slides.find((s) => s.id === live.slideId)?.section ?? "";
  return (
    <div className="section-jump" role="group" aria-label="Jump to section">
      {buttons.length > 0 && <span className="muted">Jump to section</span>}
      {buttons.map((b) => (
        <button
          key={b.key}
          type="button"
          className={`section-chip tinted ${sectionClass(b.key)}`}
          aria-current={current === b.key ? "true" : undefined}
          aria-disabled={!enabled}
          aria-keyshortcuts={hotkeys[b.key]}
          title={b.count > 1 ? `Next ${b.label} (${b.count} in this song)` : `Go to the ${b.label}`}
          onClick={() => enabled && send({ type: "section", section: b.key })}
        >
          {b.label}
          {b.count > 1 && <span className="count">×{b.count}</span>}
          {hotkeys[b.key] && <kbd>{hotkeys[b.key]}</kbd>}
        </button>
      ))}
    </div>
  );
}

/**
 * The right side of the control panel: what is on the screens right now, and the controls for it.
 * It shows the live song, which is not always the song selected on the left.
 */
export function LivePanel({ live, display, connected, send, hotkeys, blankKey, notice }: Props) {
  // While our own connection is down the commands would be dropped, so the buttons are disabled.
  const hasSong = live?.presentationId != null;
  const isLive = hasSong && connected;
  const blank = hasSong && live.blank;
  const atStart = !hasSong || live.slideIndex <= 0;
  const atEnd = !hasSong || live.slideIndex >= live.slideCount - 1;
  const nowText = display?.lyrics ?? "";
  const position = hasSong && live.slideCount > 0 ? `Slide ${live.slideIndex + 1} of ${live.slideCount}` : "";

  return (
    <section className="live" aria-label="Live output">
      {!connected && (
        <p className="live-offline" role="status">
          Control panel offline. Reconnecting…
        </p>
      )}
      <div className={`live-head${hasSong ? " on" : ""}${blank ? " blanked" : ""}`}>
        <strong>{!hasSong ? "Nothing is live" : blank ? "Live, main blank" : "Live on screen"}</strong>
        <span className="live-name">{hasSong ? live.presentationName : "Pick a song and press Go live"}</span>
        {position && <strong>{position}</strong>}
      </div>

      {/* The previews give up height first, so the buttons below never leave the screen. */}
      <div className="live-view">
        <figure className="main-preview">
          <div className="screen">{hasSong && display && <DisplayView kind="main" state={display} preview stillVideo />}</div>
          <figcaption className="visually-hidden">Main display preview</figcaption>
        </figure>

        <div className="live-side-row">
          <figure className="singers-preview">
            <div className="screen">{hasSong && display && <DisplayView kind="singers" state={display} preview />}</div>
            <figcaption className="muted">Singers</figcaption>
          </figure>
          <div className="peek next">
            <h3>Next slide</h3>
            <pre>{hasSong ? (live.nextLyrics ?? "End of song") : "—"}</pre>
          </div>
          <div className="peek">
            <h3>Private notes</h3>
            <pre>{hasSong ? live.notes || "No notes for this slide." : "—"}</pre>
          </div>
        </div>
      </div>

      <div className="live-controls">
        <button type="button" className="lg" disabled={!isLive || atStart} onClick={() => send({ type: "prev" })}>
          <Icon name="prev" />
          Previous
        </button>
        <button type="button" className="lg primary" disabled={!isLive || atEnd} onClick={() => send({ type: "next" })}>
          Next
          <Icon name="next" />
        </button>
        <button type="button" className={`lg${blank ? " blank-on" : ""}`} disabled={!isLive} onClick={() => send({ type: "blank" })} title={`Hide or show the words on the Main display${blankKey ? " (B)" : ""}`}>
          {blank ? "Show main" : "Blank main"}
        </button>
      </div>

      {hasSong && <SectionButtons live={live} enabled={isLive} hotkeys={hotkeys} send={send} />}

      <p className="live-notice" role="status">
        {notice}
      </p>

      {/* Announces slide changes to screen readers without moving focus. */}
      <p className="visually-hidden" role="status">
        {isLive && live.slideCount > 0 ? `${position} on screen. ${firstLine(nowText)}` : ""}
      </p>
    </section>
  );
}
