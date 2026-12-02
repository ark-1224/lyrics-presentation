import { useEffect, useRef, useState } from "react";
import type { ClientCommand, DisplayState, LiveInfo, Presence, SectionHotkeys } from "../../shared/types";
import { DisplayView } from "./DisplayView";
import { Icon } from "./Icon";
import { togglePopoverFrom } from "./popover";
import { SectionLabel } from "./SectionLabel";
import { sectionButtons, sectionClass } from "./sections";
import { SHORTCUT_HELP } from "./shortcuts";

interface Props {
  live: LiveInfo | null;
  display: DisplayState | null;
  /** Is the control panel's own connection to the server up? */
  connected: boolean;
  send: (cmd: ClientCommand) => void;
  /** Number keys assigned to sections, shown on the section buttons. */
  hotkeys: SectionHotkeys;
  /** A short message, e.g. when a hotkey has nothing to jump to. */
  notice: string;
  onEditHotkeys: () => void;
}

/** on = connected; off = not connected; unknown = we can't tell because our own connection is down. */
function StatusChip({ label, state }: { label: string; state: "on" | "off" | "unknown" }) {
  const text = state === "on" ? "connected" : state === "off" ? "not connected" : "unknown";
  return (
    <span className={`status-chip ${state}`}>
      <span className="dot" aria-hidden />
      {label}: {text}
    </span>
  );
}

/** Which display windows are open. Shown in the page header, since it only matters at set-up time. */
export function DisplayStatus({ presence, connected }: { presence: Presence; connected: boolean }) {
  return (
    <div className="display-status" role="group" aria-label="Display windows">
      <StatusChip label="Main display" state={!connected ? "unknown" : presence.main > 0 ? "on" : "off"} />
      <StatusChip label="Singers display" state={!connected ? "unknown" : presence.singers > 0 ? "on" : "off"} />
    </div>
  );
}

const firstLine = (text: string) => text.split("\n").find((l) => l.trim()) ?? "";

/**
 * Every slide of the live presentation as a list. Click any one to put it on the screens
 * right away, in any order (slide 1 to slide 5, back to slide 2...).
 */
function JumpList({ live, enabled, open, send }: { live: LiveInfo; enabled: boolean; open: boolean; send: (cmd: ClientCommand) => void }) {
  const box = useRef<HTMLOListElement>(null);

  // Keep the current slide in view inside the list (without scrolling the whole page).
  useEffect(() => {
    const list = box.current;
    const active = list?.querySelector<HTMLElement>("[aria-current='true']");
    if (list && active) list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
  }, [live.slideId, open]);

  return (
    <div className="jump">
      <h3>Jump to slide</h3>
      <ol ref={box} className="jump-list">
        {live.slides.map((s, i) => {
          const current = s.id === live.slideId;
          return (
            <li key={s.id}>
              <button type="button" aria-current={current} disabled={!enabled} onClick={() => send({ type: "goto", slideId: s.id })}>
                <span className="num">{i + 1}</span>
                <SectionLabel section={s.section} />
                <span className="txt">{s.text || "(empty slide)"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * One button per song section (Verse, Chorus, Bridge...) used in the live presentation.
 * Pressing one jumps to the next slide with that label after the current slide, then wraps around,
 * so repeated presses walk through a repeating chorus. The button for the section on screen is marked.
 */
function SectionButtons({ live, enabled, hotkeys, send }: { live: LiveInfo; enabled: boolean; hotkeys: SectionHotkeys; send: (cmd: ClientCommand) => void }) {
  const buttons = sectionButtons(live.slides);
  const current = live.slides.find((s) => s.id === live.slideId)?.section ?? "";
  if (buttons.length === 0) return null;
  return (
    <div className="section-jump" role="group" aria-label="Jump to section">
      {buttons.map((b) => (
        <button
          key={b.key}
          type="button"
          className={`section-chip ${sectionClass(b.key)}`}
          aria-current={current === b.key ? "true" : undefined}
          aria-disabled={!enabled}
          aria-keyshortcuts={hotkeys[b.key]}
          title={b.count > 1 ? `Next ${b.label} (${b.count} in this song)` : `Go to the ${b.label}`}
          onClick={() => enabled && send({ type: "section", section: b.key })}
        >
          <span className="sec-dot" aria-hidden />
          {b.label}
          {b.count > 1 && <span className="count">×{b.count}</span>}
          {hotkeys[b.key] && <kbd>{hotkeys[b.key]}</kbd>}
        </button>
      ))}
    </div>
  );
}

/**
 * The Live bar. It stays pinned to the top of the control panel, so Previous, Next, Blank and
 * the section buttons are one click away whichever slide is being edited. The previews and the
 * slide list open from it as a panel.
 */
export function LivePanel({ live, display, connected, send, hotkeys, notice, onEditHotkeys }: Props) {
  // While our own connection is down the commands would be dropped, so the buttons are disabled.
  const isLive = live?.presentationId != null && connected;
  const hasSong = live?.presentationId != null;
  const blank = live?.blank ?? false;
  const atStart = !live || live.slideIndex <= 0;
  const atEnd = !live || live.slideIndex >= live.slideCount - 1;

  const bar = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = details.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      const isOpen = (e as Event & { newState?: string }).newState === "open";
      setOpen(isOpen);
      // The panel hangs just under the bar, wherever the bar currently ends.
      if (isOpen && bar.current) el.style.setProperty("--live-top", `${Math.round(bar.current.getBoundingClientRect().bottom) + 8}px`);
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);

  // Esc closes the panel from anywhere. It is not light-dismissed, so it can stay open while you run the show.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      details.current?.hidePopover();
      trigger.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const nowText = display?.lyrics ?? "";
  const position = hasSong && live.slideCount > 0 ? `Slide ${live.slideIndex + 1} of ${live.slideCount}` : "";

  return (
    <section ref={bar} className="live-bar" aria-label="Live controls">
      {!connected && (
        <p className="live-offline" role="status">
          Control panel offline. Reconnecting…
        </p>
      )}
      <div className="live-bar-inner">
        <div className="live-actions">
          <button type="button" className="lg" disabled={!isLive || atStart} onClick={() => send({ type: "prev" })}>
            <Icon name="prev" />
            Previous
          </button>
          <button type="button" className="lg primary" disabled={!isLive || atEnd} onClick={() => send({ type: "next" })}>
            Next
            <Icon name="next" />
          </button>
          <button type="button" className="lg" disabled={!isLive} onClick={() => send({ type: "blank" })} aria-pressed={blank} title="Hide or show the text on both displays (B)">
            Blank
          </button>
        </div>

        {hasSong ? (
          <div className="live-now">
            <span className="live-now-line">{firstLine(nowText) || (live.slideCount === 0 ? "No slides yet" : "(empty slide)")}</span>
            <span className="live-now-meta">
              {live.presentationName}
              {position && ` · ${position}`}
              {blank && " · Text hidden on both displays"}
            </span>
          </div>
        ) : (
          <p className="live-now live-now-empty">Nothing is live. Choose a presentation and press Go live.</p>
        )}

        {hasSong && live.slides.length > 0 && <SectionButtons live={live} enabled={isLive} hotkeys={hotkeys} send={send} />}

        <button type="button" className="live-hotkeys" aria-label="Section hotkeys" title="Choose a number key for each Jump to button" onClick={onEditHotkeys}>
          <Icon name="keyboard" />
          <span className="hide-narrow">Hotkeys</span>
        </button>

        <button
          ref={trigger}
          type="button"
          className="live-details-toggle"
          aria-expanded={open}
          aria-controls="live-details"
          onClick={(e) => details.current && togglePopoverFrom(details.current, e.currentTarget)}
        >
          Slides<span className="hide-narrow"> and previews</span>
          <Icon name="down" />
        </button>
      </div>

      <p className="live-notice" role="status">
        {notice}
      </p>

      {/* Announces slide changes to screen readers without moving focus. */}
      <p className="visually-hidden" role="status">
        {isLive && live.slideCount > 0 ? `${position} on screen. ${firstLine(nowText)}` : ""}
      </p>

      <div ref={details} id="live-details" popover="manual" className="live-details" aria-label="Slides and previews">
        <div className="details-col">
          <div className="peek now">
            <h3>Now showing</h3>
            <pre>{hasSong ? nowText || "(empty slide)" : "—"}</pre>
          </div>
          <div className="peek next">
            <h3>Next</h3>
            <pre>{hasSong ? (live.nextLyrics ?? "(end of presentation)") : "—"}</pre>
          </div>
          {hasSong && live.notes && (
            <div className="peek notes">
              <h3>Notes for this slide (private)</h3>
              <pre>{live.notes}</pre>
            </div>
          )}
          <dl className="shortcuts" aria-label="Keyboard shortcuts">
            {SHORTCUT_HELP.map((s) => (
              <div key={s.keys}>
                <dt>
                  {s.keys.split(/\s{2,}/).map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </dt>
                <dd>{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="details-col">
          {open && display && (
            <div className="previews">
              <figure>
                <div className="preview-box">
                  <DisplayView kind="main" state={display} preview />
                </div>
                <figcaption>Main display{display.videoUrl ? " (video not shown in preview)" : ""}</figcaption>
              </figure>
              <figure>
                <div className="preview-box">
                  <DisplayView kind="singers" state={display} preview />
                </div>
                <figcaption>Singers display</figcaption>
              </figure>
            </div>
          )}
          {hasSong && live.slides.length > 0 && <JumpList live={live} enabled={isLive} open={open} send={send} />}
        </div>

        <button type="button" className="ghost icon details-close" aria-label="Close slides and previews" onClick={() => details.current?.hidePopover()}>
          <Icon name="x" />
        </button>
      </div>
    </section>
  );
}
