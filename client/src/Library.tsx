import { useState } from "react";
import type { Presentation } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { Menu } from "./Menu";
import { filterSongs, queryWords } from "./search";
import { useVideoStills } from "./useVideoStills";

interface Props {
  songs: Presentation[];
  selectedId: number | null;
  /** The song currently on the displays (gets a Live badge). */
  liveSongId: number | null;
  /** Is the "/" shortcut on? */
  slashKey: boolean;
  query: string;
  onQuery: (query: string) => void;
  /** Open a song in the Slides tab. */
  onOpen: (id: number) => void;
  onNewSong: () => void;
  onImport: () => void;
  importing: boolean;
  onRename: (id: number, name: string) => Promise<void>;
  onDuplicate: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

/** The Songs tab: search, open a song, and rename, duplicate or delete from each row's menu. */
export function Library({ songs, selectedId, liveSongId, slashKey, query, onQuery, onOpen, onNewSong, onImport, importing, onRename, onDuplicate, onDelete }: Props) {
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<Presentation | null>(null);
  const stills = useVideoStills(songs.flatMap((s) => (s.videoId === null ? [] : [s.videoId])));

  const searching = queryWords(query).length > 0;
  const found = filterSongs(songs, query);
  const count = `${found.length} song${found.length === 1 ? "" : "s"}`;
  const status = !searching
    ? "Click a song to open its slides."
    : found.length === 0
      ? `No song matches "${query.trim()}".`
      : `${count} match${found.length === 1 ? "es" : ""}. Enter opens the first.`;

  async function commitRename() {
    const id = renamingId;
    const name = renameValue.trim();
    setRenamingId(null);
    const current = songs.find((s) => s.id === id);
    if (id !== null && name && current && name !== current.name) await onRename(id, name);
  }

  return (
    <div className="songs">
      <div className="songs-bar">
        <input
          type="search"
          data-search="songs"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (found[0]) onOpen(found[0].id);
          }}
          placeholder={`Search songs${slashKey ? " (press /)" : ""}`}
          aria-label="Search songs"
        />
        <button type="button" onClick={onNewSong}>
          New song
        </button>
        <button type="button" onClick={onImport} disabled={importing}>
          {importing ? "Reading file…" : "Import PowerPoint"}
        </button>
      </div>
      <p className="muted" role="status">
        {songs.length === 0 ? "No songs yet. Add one, or import a PowerPoint." : status}
      </p>

      <ul className="song-list">
        {found.map((s) => (
          <li key={s.id} className={s.id === selectedId ? "selected" : ""}>
            {s.videoId !== null && stills.get(s.videoId) ? (
              <img className="song-thumb" src={stills.get(s.videoId)} alt="" />
            ) : (
              <span className={`song-thumb${s.videoId === null ? "" : " pending"}`} aria-hidden />
            )}
            {renamingId === s.id ? (
              <input
                className="rename"
                value={renameValue}
                autoFocus
                maxLength={200}
                aria-label={`Rename ${s.name}`}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setRenamingId(null);
                }}
              />
            ) : (
              <button type="button" className="open" onClick={() => onOpen(s.id)} aria-current={s.id === selectedId}>
                <span className="name">{s.name}</span>
                <span className="count">
                  {s.slideCount} slide{s.slideCount === 1 ? "" : "s"}
                </span>
              </button>
            )}
            {s.id === liveSongId && <span className="badge solid">Live</span>}
            <Menu
              label={`Actions for ${s.name}`}
              items={[
                {
                  label: "Rename",
                  icon: "pencil",
                  onSelect: () => {
                    setRenamingId(s.id);
                    setRenameValue(s.name);
                  },
                },
                { label: "Duplicate", icon: "copy", onSelect: () => void onDuplicate(s.id) },
                { label: "Delete", icon: "trash", danger: true, onSelect: () => setDeleting(s) },
              ]}
            />
          </li>
        ))}
      </ul>

      {searching && found.length === 0 && (
        <button type="button" className="songs-clear" onClick={() => onQuery("")}>
          <Icon name="x" />
          Clear search
        </button>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete song?"
          message={`"${deleting.name}" and its ${deleting.slideCount} slide${deleting.slideCount === 1 ? "" : "s"} will be permanently deleted. This can't be undone.`}
          confirmLabel="Delete song"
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
