import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

type Health =
  | { state: "checking" }
  | { state: "ok"; persistent: boolean }
  | { state: "storage-problem" }
  | { state: "down" };

/** Asks the server's health check once, so the page can say whether everything is working. */
function useHealth(): Health {
  const [health, setHealth] = useState<Health>({ state: "checking" });
  useEffect(() => {
    fetch("/healthz")
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as { persistentStorage?: boolean };
        setHealth(res.ok ? { state: "ok", persistent: body.persistentStorage !== false } : { state: "storage-problem" });
      })
      .catch(() => setHealth({ state: "down" }));
  }, []);
  return health;
}

function StatusPill({ health }: { health: Health }) {
  const label =
    health.state === "checking" ? "Checking…" : health.state === "ok" ? "Server online" : health.state === "storage-problem" ? "Storage problem" : "Can't reach the server";
  const tone = health.state === "ok" ? "ok" : health.state === "checking" ? "wait" : "bad";
  return (
    <span className={`home-status ${tone}`} role="status">
      <span className="dot" aria-hidden />
      {label}
    </span>
  );
}

interface DisplayRowProps {
  href: string;
  title: string;
  description: string;
  action: string;
}

/** A display opens in its own window so it can be dragged onto a TV. */
function DisplayRow({ href, title, description, action }: DisplayRowProps) {
  return (
    <li className="home-row">
      <div className="home-row-text">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <a className="btn" href={href} target="_blank" rel="noopener">
        {action}
        <Icon name="external" />
      </a>
    </li>
  );
}

const STEPS: { title: string; text: string }[] = [
  { title: "Prepare your songs", text: "Open the control panel, then create a presentation or import one from PowerPoint. Pick a background video and style the text." },
  { title: "Set up the screens", text: "Open each display in its own window, drag it onto its TV, and click once to go fullscreen. They then follow the control panel on their own." },
  { title: "Go live", text: "Click “Go live”, then use Next, Previous and Blank, or the arrow keys, Space and B on the keyboard." },
];

/** The landing page at "/": where to go, how to get started, and whether the server is healthy. */
export function Home() {
  const health = useHealth();

  useEffect(() => {
    document.title = "Lyric Presenter";
  }, []);

  return (
    <div className="home">
      <main className="home-inner">
        <header className="home-header">
          <div className="home-brand">
            <Logo className="home-logo" />
            <div>
              <h1>Lyric Presenter</h1>
              <p className="home-sub">Lyrics over a looping video, for church and events.</p>
            </div>
          </div>
          <StatusPill health={health} />
        </header>

        {health.state === "ok" && !health.persistent && (
          <p className="home-warning" role="alert">
            <strong>Your data is not being saved permanently.</strong> This server has no storage volume attached, so presentations and videos will be
            lost on the next redeploy. See the README for how to add a Railway Volume.
          </p>
        )}
        {health.state === "storage-problem" && (
          <p className="home-warning" role="alert">
            <strong>The server can't write to its storage.</strong> Check that the volume is mounted correctly.
          </p>
        )}

        <section className="home-hero" aria-labelledby="control-title">
          <h2 id="control-title">Control panel</h2>
          <p>Run the show: build presentations, choose backgrounds, style the text, and control what is on screen.</p>
          <a className="btn primary lg" href="/control">
            Open control panel
            <Icon name="next" />
          </a>
        </section>

        <section aria-labelledby="displays-title" className="home-displays">
          <h2 id="displays-title">Displays</h2>
          <ul className="home-rows">
            <DisplayRow
              href="/display/main"
              title="Main display"
              description="Video and lyrics. The big screen: the looping background video with the lyrics on top."
              action="Open main display"
            />
            <DisplayRow
              href="/display/singers"
              title="Singers display"
              description="Lyrics only. A clean, high-contrast screen for the singers, with no video behind the words."
              action="Open singers display"
            />
          </ul>
        </section>

        <section className="home-steps" aria-labelledby="quickstart">
          <h2 id="quickstart">Quick start</h2>
          <ol>
            {STEPS.map((s) => (
              <li key={s.title}>
                <span className="home-step-title">{s.title}</span>
                <span className="home-step-text">{s.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
