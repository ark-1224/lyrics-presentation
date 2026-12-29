import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { Video } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { checkVideoFile, formatBytes } from "./format";
import { useVideoStills } from "./useVideoStills";

interface UploadOptions {
  maxUploadMb: number;
  /** Should throw an Error with a readable message on failure. */
  onUpload: (file: File, onProgress: (fraction: number) => void, signal: AbortSignal) => Promise<void>;
}

/**
 * Uploading a video. Held by the control panel rather than the dock's panel, so the progress,
 * Cancel and any error stay on screen when the dock is closed.
 */
export function useVideoUpload({ maxUploadMb, onUpload }: UploadOptions) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ name: string; fraction: number } | null>(null);
  const [abort, setAbort] = useState<AbortController | null>(null);
  const [error, setError] = useState("");

  async function chosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again later
    if (!file) return;
    const problem = checkVideoFile(file, maxUploadMb);
    if (problem) return setError(problem);
    setError("");
    const controller = new AbortController();
    setAbort(controller);
    setUpload({ name: file.name, fraction: 0 });
    try {
      await onUpload(file, (fraction) => setUpload({ name: file.name, fraction }), controller.signal);
    } catch (err) {
      // A cancel is the operator's own choice, so it isn't shown as an error.
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUpload(null);
      setAbort(null);
    }
  }

  return {
    busy: upload !== null,
    pick: () => fileInput.current?.click(),
    input: <input ref={fileInput} type="file" accept=".mp4,.webm,video/mp4,video/webm" hidden onChange={chosen} />,
    status: (
      <>
        {upload && (
          <div className="upload-status" role="status">
            <span>
              Uploading “{upload.name}” {Math.round(upload.fraction * 100)}%{upload.fraction >= 1 && " (finishing…)"}
            </span>
            <progress max={1} value={upload.fraction} />
            <button type="button" className="sm" onClick={() => abort?.abort()}>
              Cancel
            </button>
          </div>
        )}
        {error && (
          <div className="upload-status">
            <p role="alert" className="error">
              {error}
            </p>
            <button type="button" className="sm ghost" onClick={() => setError("")} aria-label="Dismiss upload error">
              ✕
            </button>
          </div>
        )}
      </>
    ),
  };
}

interface Props {
  videos: Video[];
  maxUploadMb: number;
  /** URL of the video playing on the Main display right now, if any (deleting it affects the show). */
  liveVideoUrl: string | null;
  /** The selected song's background (null = none); undefined while no song is selected. */
  selectedVideoId: number | null | undefined;
  /** How many songs use this video. */
  usedBy: (videoId: number) => number;
  uploader: { busy: boolean; pick: () => void };
  onChoose: (videoId: number | null) => void;
  onRename: (id: number, name: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

/** Modal player so the operator can check a video (it plays muted and loops, like on the display). */
function PreviewDialog({ video, onClose }: { video: Video; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="preview-dialog" onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={`Preview of ${video.name}`}>
      <video src={video.url} controls autoPlay muted loop playsInline />
      <div className="preview-dialog-bar">
        <strong>{video.name}</strong>
        <button type="button" onClick={onClose} autoFocus>
          Close
        </button>
      </div>
    </dialog>
  );
}

const songs = (n: number) => (n ? `Used by ${n} song${n === 1 ? "" : "s"}` : "Not used");

/** The Backgrounds panel: pick the selected song's video, and upload, preview, rename or delete videos. */
export function VideoManager({ videos, maxUploadMb, liveVideoUrl, selectedVideoId, usedBy, uploader, onChoose, onRename, onDelete }: Props) {
  const [previewing, setPreviewing] = useState<Video | null>(null);
  const [deleting, setDeleting] = useState<Video | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const stills = useVideoStills(videos.map((v) => v.id));
  const noSong = selectedVideoId === undefined;

  async function commitRename() {
    const id = renamingId;
    const name = renameValue.trim();
    setRenamingId(null);
    const current = videos.find((v) => v.id === id);
    if (id !== null && name && current && name !== current.name) await onRename(id, name);
  }

  const deleteWarning = (v: Video) => {
    const parts = [`“${v.name}” will be permanently deleted. This can't be undone.`];
    const uses = usedBy(v.id);
    if (uses) parts.push(`${uses} song${uses === 1 ? " uses" : "s use"} it and will go back to no background video.`);
    if (liveVideoUrl === v.url) parts.push("It is playing on the Main display right now, which will fade to black.");
    return parts.join(" ");
  };

  return (
    <>
      <ul className="bg-list" aria-label="Background videos">
        <li className="bg-tile">
          <button type="button" className="bg-pick" aria-pressed={selectedVideoId === null} aria-label="No background video (black)" disabled={noSong} onClick={() => onChoose(null)}>
            <span className="bg-thumb" />
          </button>
          <span className="bg-name">None (black)</span>
          <span className="bg-badges">{selectedVideoId === null && <span className="badge solid">In use</span>}</span>
        </li>
        {videos.map((v) => {
          const picture = stills.get(v.id);
          const inUse = selectedVideoId === v.id;
          return (
            <li key={v.id} className="bg-tile">
              <button type="button" className="bg-pick" aria-pressed={inUse} aria-label={`Use ${v.name}`} disabled={noSong} onClick={() => onChoose(v.id)}>
                {picture ? <img className="bg-thumb" src={picture} alt="" /> : <span className="bg-thumb" />}
              </button>
              <button type="button" className="bg-preview" aria-label={`Preview ${v.name}`} title="Preview" onClick={() => setPreviewing(v)}>
                <Icon name="play" />
              </button>
              {renamingId === v.id ? (
                <input
                  className="rename"
                  value={renameValue}
                  autoFocus
                  maxLength={100}
                  aria-label={`Rename ${v.name}`}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => void commitRename()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setRenamingId(null);
                  }}
                />
              ) : (
                <span className="bg-name" title={v.name}>
                  {v.name}
                </span>
              )}
              <span className="bg-badges">
                {inUse && <span className="badge solid">In use</span>}
                {liveVideoUrl === v.url && <span className="badge">On main display</span>}
              </span>
              <span className="bg-meta muted">
                {songs(usedBy(v.id))} · {formatBytes(v.size)} · {v.mime.replace("video/", "")}
              </span>
              <span className="bg-actions">
                <button
                  type="button"
                  className="sm ghost"
                  aria-label={`Rename ${v.name}`}
                  onClick={() => {
                    setRenamingId(v.id);
                    setRenameValue(v.name);
                  }}
                >
                  Rename
                </button>
                <button type="button" className="sm ghost danger-text" aria-label={`Delete ${v.name}`} onClick={() => setDeleting(v)}>
                  Delete
                </button>
              </span>
            </li>
          );
        })}
        <li className="bg-tile">
          <button type="button" className="bg-upload" disabled={uploader.busy} onClick={uploader.pick}>
            <Icon name="upload" />
            Upload video
          </button>
          <span className="bg-meta muted">mp4 or webm, up to {maxUploadMb} MB. Short loops work best.</span>
        </li>
      </ul>

      {previewing && <PreviewDialog video={previewing} onClose={() => setPreviewing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete video?"
          message={deleteWarning(deleting)}
          confirmLabel="Delete video"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const target = deleting;
            setDeleting(null);
            void onDelete(target.id);
          }}
        />
      )}
    </>
  );
}
