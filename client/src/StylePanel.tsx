import { DEFAULT_SETTINGS, FONTS } from "../../shared/types";
import type { Align, DisplayState, DisplayStyle, FontKey, PresentationSettings } from "../../shared/types";
import type { DeepPartialSettings, Video } from "./api";
import { DisplayView } from "./DisplayView";

export type StyleTarget = "main" | "singers";

interface Props {
  settings: PresentationSettings;
  videos: Video[];
  /** Text shown in the preview (the live or first slide, or a sample). */
  sampleText: string;
  /** Which display's style is being set. Held by the caller, so it survives closing the dock. */
  target: StyleTarget;
  onTarget: (target: StyleTarget) => void;
  onChange: (patch: DeepPartialSettings) => void;
}

const ALIGN_OPTIONS: { value: Align; label: string }[] = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];

const TARGETS: { value: StyleTarget; label: string }[] = [
  { value: "main", label: "Main display" },
  { value: "singers", label: "Singers display" },
];

function Slider({ label, value, min, max, step, format, onChange }: {
  label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>
        {label} <output>{format(value)}</output>
      </span>
      {/* The <output> inside the label would claim it, so the slider gets its name and value text directly. */}
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={format(value)} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/**
 * The Text style panel, for the selected song. Changes apply to the preview instantly and reach the
 * live displays a moment later (the parent debounces the save); nothing here needs a Save button.
 */
export function StylePanel({ settings, videos, sampleText, target, onTarget, onChange }: Props) {
  const video = videos.find((v) => v.id === settings.main.videoId);
  // A throwaway display state, so the preview reacts instantly without waiting for the server.
  const sample: DisplayState = { version: 0, blank: false, lyrics: sampleText, settings, videoUrl: video?.url ?? null };

  const { videoId: _keepVideo, ...mainDefaults } = DEFAULT_SETTINGS.main; // eslint-disable-line @typescript-eslint/no-unused-vars

  const style: DisplayStyle = settings[target];
  const set = (patch: Partial<DisplayStyle>) => onChange({ [target]: patch });
  const name = TARGETS.find((t) => t.value === target)!.label;

  return (
    <div className="style-panel">
      <div className="style-target">
        <div className="segmented" role="group" aria-label="Which display">
          {TARGETS.map((t) => (
            <button key={t.value} type="button" aria-pressed={target === t.value} onClick={() => onTarget(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ghost sm"
          aria-label={`Reset ${name} to defaults`}
          onClick={() => onChange(target === "main" ? { main: mainDefaults } : { singers: DEFAULT_SETTINGS.singers })}
        >
          Reset to defaults
        </button>
      </div>

      <div className="style-fields">
        <label className="field">
          <span>Font</span>
          <select value={style.font} onChange={(e) => set({ font: e.target.value as FontKey })}>
            {(Object.keys(FONTS) as FontKey[]).map((key) => (
              <option key={key} value={key}>
                {FONTS[key].label}
              </option>
            ))}
          </select>
        </label>
        <Slider label="Text size" value={style.fontSize} min={2} max={20} step={0.5} format={(v) => `${v}% of screen height`} onChange={(fontSize) => set({ fontSize })} />
        <label className="field">
          <span>Text color</span>
          <input type="color" value={style.color} onChange={(e) => set({ color: e.target.value })} />
        </label>
        <fieldset className="field align">
          <legend>Alignment</legend>
          <div className="segmented" role="group" aria-label="Alignment">
            {ALIGN_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={style.align === o.value} onClick={() => set({ align: o.value })}>
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>
        <Slider
          label="Vertical position"
          value={style.vertical}
          min={0}
          max={100}
          step={1}
          format={(v) => (v <= 5 ? "top" : v >= 95 ? "bottom" : v === 50 ? "middle" : `${v}%`)}
          onChange={(vertical) => set({ vertical })}
        />
        <Slider label="Outline / shadow" value={style.shadow} min={0} max={10} step={0.5} format={(v) => (v === 0 ? "off" : String(v))} onChange={(shadow) => set({ shadow })} />
        <label className="field checkbox">
          <input type="checkbox" checked={style.bold} onChange={(e) => set({ bold: e.target.checked })} />
          <span>Bold text</span>
        </label>
        {target === "singers" && (
          <label className="field">
            <span>Background color</span>
            <input type="color" value={settings.singers.backgroundColor} onChange={(e) => onChange({ singers: { backgroundColor: e.target.value } })} />
          </label>
        )}
      </div>

      <figure className="style-preview">
        <div className="preview-box">
          <DisplayView kind={target} state={sample} preview stillVideo />
        </div>
        <figcaption>{target === "singers" ? "Preview" : video ? "Preview on the video's first frame" : "Preview (no video selected)"}</figcaption>
      </figure>
    </div>
  );
}
