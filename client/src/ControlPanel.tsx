import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { mergeSettings } from "../../shared/types";
import { isCustomSection, sectionForDigit } from "../../shared/types";
import type { CustomSection, DisplayState, HotkeyDigit, LiveInfo, Presence, SectionHotkeys, SectionId, SlideSection } from "../../shared/types";
import { ApiError, api, setUnauthorizedHandler } from "./api";
import type { DeepPartialSettings, Presentation, PresentationDetail, SessionInfo, Slide, Video } from "./api";
import { EmptyState } from "./EmptyState";
import { HotkeysDialog } from "./HotkeysDialog";
import { Library } from "./Library";
import { Dock, DOCK_TABS } from "./Dock";
import type { DockTab } from "./Dock";
import { DisplayStatus, LivePanel } from "./LivePanel";
import { Menu } from "./Menu";
import { Login } from "./Login";
import { Logo } from "./Logo";
import { NewSongDialog } from "./NewSongDialog";
import { usageCount } from "./order";
import { usePptxImport } from "./PptxImport";
import { useFindLyrics } from "./FindLyrics";
import { SlideEditor } from "./SlideEditor";
import { sectionLabel } from "./sections";
import { commandFor, digitFor, isTypingTarget, loadSingleKeys, saveSingleKeys, shortcutFor } from "./shortcuts";
import { failedKey, forgetDraft, hasDrafts, retryDrafts, subscribeDrafts } from "./drafts";
import { SlidesTab } from "./SlidesTab";
import { useSocket } from "./socket";
import { StylePanel } from "./StylePanel";
import type { StyleTarget } from "./StylePanel";
import { Tabs } from "./Tabs";
import { useVideoUpload, VideoManager } from "./VideoManager";

type Tab = "songs" | "slides";
const TABS: { id: Tab; label: string }[] = [
  { id: "songs", label: "Songs" },
  { id: "slides", label: "Slides" },
];

const FALLBACK_SAMPLE = "Amazing grace, how sweet the sound\nThat saved a wretch like me";

/** Combine two partial settings patches (later values win within each section). */
function mergePatches(a: DeepPartialSettings | undefined, b: DeepPartialSettings): DeepPartialSettings {
  return { main: { ...a?.main, ...b.main }, singers: { ...a?.singers, ...b.singers } };
}

const SELECTED_KEY = "lp.selectedPresentation";

function loadSelected(): number | null {
  try {
    const n = Number(localStorage.getItem(SELECTED_KEY));
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
function saveSelected(id: number | null) {
  try {
    if (id === null) localStorage.removeItem(SELECTED_KEY);
    else localStorage.setItem(SELECTED_KEY, String(id));
  } catch {
    /* storage blocked: the selection just won't be remembered */
  }
}

/** /control: handles the optional password, then shows the workspace. */
export function ControlPanel() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [error, setError] = useState("");

  // Find out whether a password is needed; any later 401 sends us back to the login screen.
  useEffect(() => {
    setUnauthorizedHandler(() => setSession((s) => (s ? { ...s, authenticated: false } : s)));
    api.session().then(setSession).catch((err: unknown) => setError(err instanceof Error ? err.message : "Can't reach the server"));
  }, []);

  if (!session) return <main className="loading">{error || "Loading…"}</main>;
  if (!session.authenticated) return <Login onSuccess={() => setSession({ ...session, authenticated: true })} />;

  async function signOut() {
    await api.logout().catch(() => {});
    setSession((s) => (s ? { ...s, authenticated: false } : s));
  }
  return <Workspace authRequired={session.authRequired} onSignOut={() => void signOut()} />;
}

/** Everything that needs a logged-in operator: live controls, library, slides, videos. */
function Workspace({ authRequired, onSignOut }: { authRequired: boolean; onSignOut: () => void }) {
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(loadSelected);
  const [loadedDetail, setDetail] = useState<PresentationDetail | null>(null);
  // Remember which presentation the focus belongs to, so it never leaks onto another one.
  const [focus, setFocus] = useState<{ presentationId: number; slideId: number } | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [maxUploadMb, setMaxUploadMb] = useState(500);
  const [tab, setTab] = useState<Tab>("slides");
  const [dock, setDock] = useState<DockTab | null>(null);
  const [styleTarget, setStyleTarget] = useState<StyleTarget>("main");
  const [songQuery, setSongQuery] = useState("");
  const [slideQuery, setSlideQuery] = useState("");
  const [editing, setEditing] = useState(false);
  /** In a song that isn't live, a click only selects a slide: Go live starts there. */
  const [pickedSlideId, setPickedSlideId] = useState<number | null>(null);
  const [naming, setNaming] = useState(false);
  const [error, setError] = useState("");
  // Number keys that jump to a section (saved on the server).
  const [hotkeys, setHotkeys] = useState<SectionHotkeys>({});
  const [hotkeysOpen, setHotkeysOpen] = useState(false);
  const [hotkeyError, setHotkeyError] = useState("");
  const [singleKeys, setSingleKeys] = useState(loadSingleKeys);
  // A short message in the Live bar, e.g. when a hotkey has nothing to jump to.
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Live state, pushed by the server over the WebSocket.
  const [live, setLive] = useState<LiveInfo | null>(null);
  const [display, setDisplay] = useState<DisplayState | null>(null);
  const [presence, setPresence] = useState<Presence>({ main: 0, singers: 0 });
  const { connected, send } = useSocket("control", (msg) => {
    if (msg.type === "live") {
      setLive(msg.live);
      setPresence(msg.presence);
      setDisplay(msg.display);
    }
  });

  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) return; // login screen takes over
    setError(err instanceof Error ? err.message : "Something went wrong");
  }, []);

  // The key handler below is set up once, so it reads the newest state through this ref.
  // songReady: the selected song has loaded, so its Slides tab (and search box) can be shown.
  const songReady = loadedDetail !== null && loadedDetail.id === selectedId;
  const latest = useRef({ hotkeys, live, connected, tab, songReady, singleKeys });
  useEffect(() => {
    latest.current = { hotkeys, live, connected, tab, songReady, singleKeys };
  });

  const say = useCallback((message: string) => {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  }, []);

  // --- Keyboard shortcuts for the live controls ----------------------------------------------
  useEffect(() => {
    /** A number key: jump to the section it is assigned to, if the live song has one. */
    const onDigit = (digit: HotkeyDigit, e: KeyboardEvent) => {
      const { hotkeys: keys, live: song, connected: online } = latest.current;
      const section = sectionForDigit(keys, digit);
      if (!section || !online || song?.presentationId == null) return;
      e.preventDefault();
      if (!song.slides.some((s) => s.section === section)) return say(`No slide in this song is labelled ${sectionLabel(section)}.`);
      send({ type: "section", section });
    };
    /** "/": put the cursor in the search box of the songs or of the slides. */
    const openSearch = () => {
      // Always end in a text box: with nowhere to type, the letters would drive the screens.
      const where = latest.current.tab === "songs" || !latest.current.songReady ? "songs" : "slides";
      flushSync(() => {
        setTab(where);
        if (where === "slides") setEditing(false);
      });
      const input = document.querySelector<HTMLInputElement>(`[data-search="${where}"]`);
      input?.focus();
      input?.select();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key === "Escape" && isTypingTarget(target)) return void target?.blur(); // back to shortcut mode
      if (document.querySelector("dialog[open], .menu:popover-open")) return; // a dialog or menu is open
      if (target?.closest?.("[data-own-keys]")) return; // menus and tabs use the arrow keys themselves
      if (target?.closest?.("[aria-roledescription='sortable']")) return; // keyboard drag-and-drop uses Space/arrows
      // A dock slider, list, colour or tick box last used with the mouse gives the keys back to the slides.
      const pointed = target?.dataset?.pointer !== undefined;
      const press = { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, repeat: e.repeat, target: pointed ? null : target };
      const action = shortcutFor(press, latest.current.singleKeys);
      if (!action) {
        const digit = digitFor(press, latest.current.singleKeys);
        if (!digit) return;
        if (pointed) target?.blur();
        onDigit(digit, e);
        return;
      }
      e.preventDefault();
      if (pointed) target?.blur();
      if (action === "search") return openSearch();
      const { live: song, connected: online } = latest.current;
      const command = commandFor(action, online && song?.presentationId != null);
      if (command) send(command);
    };
    // Space on a focused button would otherwise ALSO click that button when released.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && (e.target as HTMLElement | null)?.tagName === "BUTTON") e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [send, say]);

  // --- Loading data ----------------------------------------------------------------------------
  const applyList = useCallback((list: Presentation[]) => {
    setPresentations(list);
    // Keep the selection valid: fall back to the first presentation if it was removed.
    setSelectedId((cur) => (cur !== null && list.some((p) => p.id === cur) ? cur : (list[0]?.id ?? null)));
  }, []);

  const refreshList = useCallback(async () => {
    try {
      applyList(await api.listPresentations());
    } catch (err) {
      fail(err);
    }
  }, [applyList, fail]);

  useEffect(() => {
    api.listPresentations().then(applyList).catch(fail);
    api
      .getHotkeys()
      .then((r) => setHotkeys(r.hotkeys))
      .catch(fail);
    api
      .listVideos()
      .then((r) => {
        setVideos(r.videos);
        setMaxUploadMb(r.maxUploadMb);
      })
      .catch(fail);
  }, [applyList, fail]);

  // Load the slides of the selected presentation.
  useEffect(() => {
    saveSelected(selectedId);
    if (selectedId === null) return;
    let cancelled = false; // ignore a slow response if the selection changed meanwhile
    api
      .getPresentation(selectedId)
      .then((d) => !cancelled && setDetail(d))
      .catch((err) => !cancelled && fail(err));
    return () => {
      cancelled = true;
    };
  }, [selectedId, fail]);

  // Only show slides that belong to the current selection (hides stale data while loading).
  const detail = loadedDetail?.id === selectedId ? loadedDetail : null;
  const focusSlideId = focus && detail && focus.presentationId === detail.id ? focus.slideId : null;
  const isLive = detail !== null && live?.presentationId === detail.id;

  const setSlides = (fn: (slides: Slide[]) => Slide[]) => setDetail((d) => (d ? { ...d, slides: fn(d.slides) } : d));
  const bumpCount = (id: number, delta: number) =>
    setPresentations((list) => list.map((p) => (p.id === id ? { ...p, slideCount: p.slideCount + delta } : p)));

  // --- Song actions ------------------------------------------------------------------------
  /** Select a song and show its slides. Nothing on the screens changes. */
  function openSong(id: number) {
    if (id !== selectedId) {
      setSlideQuery("");
      setEditing(false);
      setPickedSlideId(null);
    }
    setSelectedId(id);
    setTab("slides");
  }
  async function createPresentation(name: string) {
    try {
      const p = await api.createPresentation(name);
      await refreshList();
      setSongQuery("");
      openSong(p.id);
    } catch (err) {
      fail(err);
    } finally {
      setNaming(false);
    }
  }
  const importer = usePptxImport({
    onError: setError,
    onImported: async (p) => {
      await refreshList();
      setSongQuery("");
      openSong(p.id);
    },
  });
  const finder = useFindLyrics({
    target: detail ? { id: detail.id, name: detail.name } : null,
    onCreated: async (p) => {
      setDock(null);
      await refreshList();
      setSongQuery("");
      openSong(p.id);
    },
    onAdded: (id, added) => {
      setDock(null);
      setDetail((d) => (d && d.id === id ? { ...d, slides: [...d.slides, ...added] } : d));
      bumpCount(id, added.length);
      setSlideQuery("");
      setTab("slides");
    },
  });
  /** Open Find lyrics with the cursor in its search box, so typing can't reach the screens. */
  function openFind() {
    flushSync(() => setDock("find"));
    document.querySelector<HTMLInputElement>('[data-search="lyrics"]')?.focus();
  }
  async function renamePresentation(id: number, name: string) {
    try {
      await api.renamePresentation(id, name);
      await refreshList();
      setDetail((d) => (d && d.id === id ? { ...d, name } : d));
    } catch (err) {
      fail(err);
    }
  }
  async function duplicatePresentation(id: number) {
    try {
      const copy = await api.duplicatePresentation(id);
      await refreshList();
      setSongQuery("");
      setEditing(false);
      setSelectedId(copy.id);
    } catch (err) {
      fail(err);
    }
  }
  async function deletePresentation(id: number) {
    try {
      await api.deletePresentation(id);
      if (id === selectedId) {
        setSlideQuery("");
        setEditing(false);
      }
      await refreshList();
    } catch (err) {
      fail(err);
    }
  }

  // --- Slide actions ------------------------------------------------------------------------
  async function addSlide() {
    if (!detail) return;
    try {
      const slide = await api.addSlide(detail.id);
      setSlides((s) => [...s, slide]);
      bumpCount(detail.id, 1);
      setFocus({ presentationId: detail.id, slideId: slide.id });
      setEditing(true); // a new slide is empty: go straight to typing
    } catch (err) {
      fail(err);
    }
  }

  // Rethrows so the slide card can show "couldn't save".
  const saveSlide = useCallback(
    async (id: number, patch: { lyrics: string; notes: string }) => {
      try {
        const updated = await api.updateSlide(id, patch);
        setDetail((d) => (d && d.id === updated.presentationId ? { ...d, slides: d.slides.map((s) => (s.id === id ? updated : s)) } : d));
      } catch (err) {
        fail(err);
        throw err;
      }
    },
    [fail],
  );

  // Text that couldn't be saved (see drafts.ts): say so wherever the operator is, and warn
  // before the page is closed with words the server doesn't have.
  const failed = useSyncExternalStore(subscribeDrafts, failedKey);
  const failedIds = failed ? failed.split(",").map(Number) : [];
  // The edit cards already say "Not saved", so the banner is only needed for slides not on show there.
  const cardsSayIt = tab === "slides" && editing && failedIds.every((id) => detail?.slides.some((s) => s.id === id));
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => hasDrafts() && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const retrySave = () =>
    retryDrafts(async (id, text) => {
      try {
        await saveSlide(id, text);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) throw err;
        forgetDraft(id); // the slide no longer exists
      }
      setError("");
    });

  async function deleteSlide(id: number) {
    if (!detail) return;
    try {
      await api.deleteSlide(id);
      forgetDraft(id);
      setSlides((s) => s.filter((x) => x.id !== id).map((x, i) => ({ ...x, position: i })));
      bumpCount(detail.id, -1);
    } catch (err) {
      fail(err);
    }
  }

  /** Label a slide (Verse, Chorus, Bridge...). Shown at once; put back if the save fails. */
  async function setSlideSection(id: number, section: SlideSection) {
    const before = detail?.slides.find((s) => s.id === id)?.section ?? "";
    setSlides((ss) => ss.map((s) => (s.id === id ? { ...s, section } : s)));
    try {
      // The server may adjust capitals to match a custom name already used in this song.
      const saved = await api.updateSlide(id, { section });
      setSlides((ss) => ss.map((s) => (s.id === id ? { ...s, section: saved.section } : s)));
    } catch (err) {
      setSlides((ss) => ss.map((s) => (s.id === id ? { ...s, section: before } : s)));
      fail(err);
    }
  }

  /** Save the hotkeys at once; put the old ones back (and say so) if the server refuses. */
  async function changeHotkeys(next: SectionHotkeys) {
    const before = hotkeys;
    setHotkeys(next);
    setHotkeyError("");
    try {
      setHotkeys((await api.setHotkeys(next)).hotkeys);
    } catch (err) {
      setHotkeys(before);
      if (!(err instanceof ApiError && err.status === 401)) setHotkeyError("Couldn't save the hotkeys. The previous keys are back.");
    }
  }

  /** Rename a custom section on every slide of this song that carries it. */
  async function renameSection(from: CustomSection, to: SectionId) {
    if (!detail) return;
    const presentationId = detail.id;
    try {
      const updated = await api.renameSection(presentationId, from, to);
      const labels = new Map(updated.map((s) => [s.id, s.section]));
      // Take only the labels: the cards may hold newer text than this response.
      setDetail((d) =>
        d && d.id === presentationId ? { ...d, slides: d.slides.map((s) => ({ ...s, section: labels.get(s.id) ?? s.section })) } : d,
      );
    } catch (err) {
      fail(err);
    }
  }

  const orderQueue = useRef<Promise<unknown>>(Promise.resolve());
  const latestOrder = useRef(new Map<number, number>());
  async function reorderSlides(slideIds: number[]) {
    if (!detail) return;
    const id = detail.id;
    // Optimistic: show the new order immediately. Saves are queued, so quick clicks arrive in order.
    // Each one carries the whole order, so only a failure of the newest matters: reload then.
    const request = (latestOrder.current.get(id) ?? 0) + 1;
    latestOrder.current.set(id, request);
    setSlides((s) => slideIds.map((slideId, i) => ({ ...s.find((x) => x.id === slideId)!, position: i })));
    orderQueue.current = orderQueue.current
      .then(() => api.reorderSlides(id, slideIds))
      .catch((err) => {
        if (latestOrder.current.get(id) !== request) return;
        fail(err);
        return api
          .getPresentation(id)
          .then((d) => setDetail((cur) => (cur && cur.id === d.id ? d : cur)))
          .catch(() => {});
      });
    await orderQueue.current;
  }

  // --- Going live ---------------------------------------------------------------------------------
  // A click in the live song shows that slide. In any other song it only selects, so the screens
  // cannot change by accident. ("goto" is refused by the server unless the song is the live one.)
  const startSlideId = detail && (detail.slides.find((s) => s.id === pickedSlideId) ?? detail.slides[0])?.id;
  const showSlide = (slideId: number) => send({ type: "goto", slideId });
  const pickSlide = (slideId: number) => (isLive ? showSlide(slideId) : setPickedSlideId(slideId));
  const goLive = () => detail && send({ type: "show", presentationId: detail.id, slideId: startSlideId ?? undefined });

  // --- Styling (debounced so dragging a slider doesn't send a request per pixel) -----------------
  const pendingStyle = useRef<{ id: number; patch: DeepPartialSettings } | null>(null);
  const styleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flushStyle = useCallback(async () => {
    clearTimeout(styleTimer.current);
    const pending = pendingStyle.current;
    pendingStyle.current = null;
    if (!pending) return;
    try {
      await api.updateSettings(pending.id, pending.patch);
    } catch (err) {
      fail(err);
      // Our optimistic copy may now differ from the server: reload the truth.
      api
        .getPresentation(pending.id)
        .then((d) => setDetail((cur) => (cur && cur.id === d.id ? d : cur)))
        .catch(() => {});
    }
  }, [fail]);

  // Send anything still waiting when the selection changes or the panel closes.
  useEffect(() => () => void flushStyle(), [selectedId, flushStyle]);

  function changeStyle(patch: DeepPartialSettings) {
    if (!detail) return;
    const id = detail.id;
    if (pendingStyle.current && pendingStyle.current.id !== id) void flushStyle();
    pendingStyle.current = { id, patch: mergePatches(pendingStyle.current?.patch, patch) };
    if (patch.main?.videoId !== undefined) {
      const videoId = patch.main.videoId;
      setPresentations((list) => list.map((p) => (p.id === id ? { ...p, videoId } : p))); // its thumbnail
    }
    // Show the change immediately; the server uses the same rules (clamping etc.), so they agree.
    setDetail((d) => (d && d.id === id ? { ...d, settings: mergeSettings(d.settings, patch) } : d));
    clearTimeout(styleTimer.current);
    styleTimer.current = setTimeout(() => void flushStyle(), 200);
  }

  // --- Video library ---------------------------------------------------------------------------
  const reloadVideos = useCallback(() => {
    api
      .listVideos()
      .then((r) => {
        setVideos(r.videos);
        setMaxUploadMb(r.maxUploadMb);
      })
      .catch(fail);
  }, [fail]);

  // Re-read the list when the dock opens, so uploads from another window show up.
  useEffect(() => {
    if (dock) reloadVideos();
  }, [dock, reloadVideos]);

  async function uploadVideo(file: File, onProgress: (fraction: number) => void, signal: AbortSignal) {
    const video = await api.uploadVideo(file, onProgress, signal); // errors go to the manager, which shows them
    setVideos((vs) => [...vs, { ...video, usedBy: 0 }].sort((x, y) => x.name.localeCompare(y.name)));
  }
  const uploader = useVideoUpload({ maxUploadMb, onUpload: uploadVideo });
  async function renameVideo(id: number, name: string) {
    try {
      const v = await api.renameVideo(id, name);
      setVideos((vs) => vs.map((x) => (x.id === id ? { ...x, name: v.name } : x)).sort((x, y) => x.name.localeCompare(y.name)));
    } catch (err) {
      fail(err);
    }
  }
  async function deleteVideo(id: number) {
    try {
      await api.deleteVideo(id);
      // The server cleared this video from every presentation that used it; mirror that here.
      setPresentations((list) => list.map((p) => (p.videoId === id ? { ...p, videoId: null } : p)));
      setDetail((d) =>
        d && d.settings.main.videoId === id ? { ...d, settings: { ...d.settings, main: { ...d.settings.main, videoId: null } } } : d,
      );
      reloadVideos();
    } catch (err) {
      fail(err);
    }
  }

  // Preview text: what is on screen if this presentation is live, else its first non-empty slide.
  const sampleText = (isLive ? display?.lyrics : detail?.slides.find((sl) => sl.lyrics.trim())?.lyrics) || FALLBACK_SAMPLE;

  const noSong = (
    <div className="editor">
      {selectedId !== null ? (
        <p className="muted">Loading…</p>
      ) : presentations.length ? (
        <EmptyState title="Select a song">Pick one in the Songs tab to see its slides.</EmptyState>
      ) : (
        <EmptyState
          title="Create your first song"
          action={
            <button type="button" className="primary" onClick={() => setNaming(true)}>
              New song
            </button>
          }
        >
          Add its slides, then press Go live. You can also import a PowerPoint.
        </EmptyState>
      )}
    </div>
  );

  return (
    <div className={`control${dock ? " dock-open" : ""}${tab === "slides" && editing ? " editing" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to songs and slides
      </a>
      <header className="topbar">
        <Logo className="topbar-logo" />
        <h1>Lyric Presenter</h1>
        <button type="button" className="tool" onClick={() => setNaming(true)}>
          New song
        </button>
        <button type="button" className="tool" onClick={importer.pick} disabled={importer.busy}>
          {importer.busy ? "Reading file…" : "Import PowerPoint"}
        </button>
        <button type="button" className="tool" onClick={openFind}>
          Find lyrics
        </button>
        <button type="button" className="tool" title="Keyboard shortcuts and section hotkeys" onClick={() => setHotkeysOpen(true)}>
          Hotkeys
        </button>
        <DisplayStatus presence={presence} connected={connected} />
        {authRequired && (
          <button type="button" className="tool signout ghost" onClick={onSignOut}>
            Sign out
          </button>
        )}
        {/* On a phone the toolbar and the dock's buttons live in here. */}
        <Menu
          label="More actions"
          text="More"
          className="phone-only"
          items={[
            // These two end in a new song, so the dock makes way for it.
            {
              label: "New song",
              onSelect: () => {
                setDock(null);
                setNaming(true);
              },
            },
            {
              label: "Import PowerPoint",
              onSelect: () => {
                if (importer.busy) return;
                setDock(null);
                importer.pick();
              },
            },
            { label: "Hotkeys", onSelect: () => setHotkeysOpen(true) },
            ...DOCK_TABS.map((t) => ({ label: t.label, onSelect: () => (t.id === "find" ? openFind() : setDock(t.id)) })),
            ...(authRequired ? [{ label: "Sign out", onSelect: onSignOut }] : []),
          ]}
        />
      </header>

      {hotkeysOpen && (
        <HotkeysDialog
          hotkeys={hotkeys}
          customSections={[...new Set([...(detail?.slides ?? []), ...(live?.slides ?? [])].map((s) => s.section).filter(isCustomSection))]}
          error={hotkeyError}
          onChange={(next) => void changeHotkeys(next)}
          singleKeys={singleKeys}
          onSingleKeys={(on) => {
            setSingleKeys(on);
            saveSingleKeys(on);
          }}
          onClose={() => {
            setHotkeysOpen(false);
            setHotkeyError("");
          }}
        />
      )}
      {naming && <NewSongDialog onCreate={createPresentation} onCancel={() => setNaming(false)} />}
      {importer.dialog}
      {finder.dialog}

      {error && (
        <div className="banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            ✕
          </button>
        </div>
      )}

      {failedIds.length > 0 && !cardsSayIt && (
        <div className="banner" role="alert">
          <span>
            {failedIds.length} slide{failedIds.length === 1 ? " has" : "s have"} changes that aren't saved yet. Keep this page open.
          </span>
          <button type="button" onClick={() => void retrySave()}>
            Try again
          </button>
        </div>
      )}

      <div className="panes">
        <main id="main" tabIndex={-1} className="workarea">
          <div className="workarea-head">
            <Tabs label="Songs and slides" tabs={TABS} value={tab} onChange={setTab} panelId="tab-panel" />
            <span className="muted">
              {presentations.length} song{presentations.length === 1 ? "" : "s"}
            </span>
          </div>
          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`tab-panel ${tab}`}>
            {tab === "songs" ? (
              <Library
                songs={presentations}
                selectedId={selectedId}
                liveSongId={live?.presentationId ?? null}
                query={songQuery}
                onQuery={setSongQuery}
                slashKey={singleKeys}
                onOpen={openSong}
                onNewSong={() => setNaming(true)}
                onImport={importer.pick}
                importing={importer.busy}
                onRename={renamePresentation}
                onDuplicate={duplicatePresentation}
                onDelete={deletePresentation}
              />
            ) : !detail ? (
              noSong
            ) : (
              <SlidesTab
                key={detail.id}
                name={detail.name}
                slides={detail.slides}
                songLive={isLive}
                liveSlideId={isLive ? (live?.slideId ?? null) : null}
                selectedSlideId={startSlideId ?? null}
                connected={connected}
                editing={editing}
                onEditing={(next) => {
                  setEditing(next);
                  if (!next) setFocus(null);
                }}
                slashKey={singleKeys}
                query={slideQuery}
                onQuery={setSlideQuery}
                onPick={pickSlide}
                onGoLive={goLive}
                onAdd={() => void addSlide()}
                editor={
                  <SlideEditor
                    slides={detail.slides}
                    focusSlideId={focusSlideId}
                    songLive={isLive}
                    liveSlideId={isLive ? (live?.slideId ?? null) : null}
                    onShow={showSlide}
                    onAdd={addSlide}
                    onSave={saveSlide}
                    onDelete={deleteSlide}
                    onReorder={reorderSlides}
                    onSetSection={setSlideSection}
                    onRenameSection={renameSection}
                  />
                }
              />
            )}
          </div>
        </main>
        <LivePanel live={live} display={display} connected={connected} send={send} hotkeys={singleKeys ? hotkeys : {}} blankKey={singleKeys} notice={notice} />
      </div>

      {uploader.input}
      <Dock
        open={dock}
        onOpen={(t) => (t === "find" ? openFind() : setDock(t))}
        hint={
          dock === "find"
            ? "Nothing changes on screen until you show a slide"
            : detail
              ? `Applies to the selected song: ${detail.name}${isLive ? " (on screen now, so changes show at once)" : ""}`
              : "Pick a song to change its background and text style"
        }
        status={uploader.status}
      >
        {dock === "find" ? (
          finder.panel
        ) : dock === "backgrounds" ? (
          <VideoManager
            videos={videos}
            maxUploadMb={maxUploadMb}
            liveVideoUrl={display?.videoUrl ?? null}
            selectedVideoId={detail ? detail.settings.main.videoId : undefined}
            usedBy={(videoId) => usageCount(presentations, videoId)}
            uploader={uploader}
            onChoose={(videoId) => changeStyle({ main: { videoId } })}
            onRename={renameVideo}
            onDelete={deleteVideo}
          />
        ) : detail ? (
          <StylePanel settings={detail.settings} videos={videos} sampleText={sampleText} target={styleTarget} onTarget={setStyleTarget} onChange={changeStyle} />
        ) : (
          <p className="muted">Pick a song to set its text style.</p>
        )}
      </Dock>
    </div>
  );
}
