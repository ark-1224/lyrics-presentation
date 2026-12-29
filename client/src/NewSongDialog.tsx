import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

/** Ask for the name of a new song. */
export function NewSongDialog({ onCreate, onCancel }: { onCreate: (name: string) => Promise<void>; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    await onCreate(name.trim());
  }

  return (
    <dialog ref={ref} className="confirm" onCancel={onCancel} aria-labelledby="new-song-title">
      <form onSubmit={submit}>
        <div className="dialog-body">
          <h2 id="new-song-title">New song</h2>
          <label className="field">
            <span>Song name</span>
            <input value={name} autoFocus maxLength={200} onChange={(e) => setName(e.target.value)} />
          </label>
        </div>
        <div className="dialog-actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!name.trim() || saving}>
            Create
          </button>
        </div>
      </form>
    </dialog>
  );
}
