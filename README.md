# Lyric Presenter

Lyric presentation web app for church/event use. One operator controls everything from a
browser; two display windows (Main with video, Singers with lyrics only) stay in sync.

> Status: all five build steps are done: **(a)** setup/deploy/health check, **(b)** control panel,
> **(c)** real-time sync with the two displays, **(d)** video manager + styling controls, and
> **(e)** PowerPoint import. The full Railway checklist and final summary are still to come.

## Stack

Node 22 + TypeScript, Express (server), React + Vite (frontend), SQLite via `better-sqlite3`.
One app, one process, one Docker image.

## What works now

Open `/control`. The left side has two tabs: **Songs** (search, open, rename, duplicate and delete;
a "song" is stored as a presentation) and **Slides** (the selected song as small cards, with search
by any words and "Scroll to" buttons for each section). **Edit** turns the cards into a list: drag or
use the up and down buttons to reorder, pick the section, edit lyrics and private notes, or delete.
Edits autosave and each slide says **Saving…**, **Saved** or **Not saved**; text that could not be
saved is kept in the page until it is (there is a **Try again** button, and closing the page warns you).
The right side always shows what is on the screens. The strip along the bottom opens **Backgrounds**,
**Text style** and **Find lyrics**. Data lives in `DATA_DIR/app.db`.

On a phone the screen keeps the live preview, the section buttons, Songs and Slides, and pins
**Previous / Next / Blank main** to the bottom. Everything else is under **More**. The Singers preview,
next slide and private notes are left out there.

## Running a service (live sync)

1. Open `/control` on the laptop. Open `/display/main` and `/display/singers` in two more
   browser windows, drag each onto its own TV (extended display) and click **Click to start** in
   each (that click is what lets the browser go fullscreen). The control panel shows a green
   light for each connected display.
2. Open a song and press **Go live**. It starts on the slide you clicked, or on the first one.
   In the live song, one click on a card puts that slide on screen. In any other song a click only
   selects, so you can look through or edit the next song without touching the screens.
   **Sections:** press **Edit** and give a slide a section (Verse, Chorus, Bridge, plus Intro, Pre-chorus,
   Tag, Outro) with its dropdown, or pick **Custom name…** to type your own (for example Refrain).
   A custom name is set on that slide only; **Rename** changes it on every slide of the song that uses it.
   Under the preview there is one button per section used in the live song:
   press **Chorus** to jump to the next chorus after the current slide (pressing again goes to the one
   after, then wraps around), **Bridge** for the bridge, and so on.
   **Hotkeys:** click **Hotkeys** in the top bar to give any section a number key (1 to 0). While a song
   is live, pressing that key does the same as clicking the section's button. The keys are saved on the
   server, so every browser shares them.
3. Run the show with **Previous / Next / Blank main**, or the keyboard: **→ ↓ Space** next,
   **← ↑** previous, **B** blank the Main display, **/** search. **Blank main** hides the words on the
   Main display only: the video keeps playing and the Singers display keeps the lyrics. It stays on
   until you press **Show main**. Shortcuts pause while you are typing in a text box (press **Esc** to
   leave it). **B**, **/** and the number keys can be switched off under **Hotkeys** (remembered in
   that browser). Display windows that were already open need a reload after an update.

How it works: the server keeps the one true state (which presentation, which slide, blank on/off,
styling) and pushes it to every window over a WebSocket at `/ws`. A display that refreshes or joins
late gets the full state immediately; if its connection drops it keeps showing the last slide and
reconnects by itself. Private notes are never sent to the display windows.

## Importing from PowerPoint

Click **Import PowerPoint** in the **Songs** tab, beside the search box (on a phone, also under
**More**), and pick a file. You get a review
screen before anything is saved:

- every slide becomes one lyric slide, in slideshow order; the slide's text is the lyrics and its
  speaker notes become the private notes;
- only text and notes are read. Pictures, shapes, animations and styling are ignored, as are slide
  numbers, dates and footers;
- slides with no text are listed as **Empty** and unticked (skipped) by default; slides hidden in
  PowerPoint are flagged **Hidden**. Tick or untick any slide, edit any text, and rename the
  presentation, then click **Import**. Cancel creates nothing.

Not supported: old binary `.ppt` files and password-protected files (the message tells you to
re-save as `.pptx` in PowerPoint). Files over 50 MB, over 500 slides, or that expand to an
unreasonable size are refused.

## Find lyrics

**Find lyrics** is in the bottom strip and, on a phone, under **More**.

- **Search the web (new tab)** opens a DuckDuckGo search for the song in a new tab. The app itself does
  not fetch lyrics from anywhere and needs no key.
- Paste the lyrics into the box, leaving a blank line between slides, and click **Review slides**. A
  line that only names a section (`Chorus`, `Verse 2:`, `[Bridge]`) sets that slide's section and is
  left off the screen.
- In the review you can **Split** a slide at the cursor, **Merge with next**, edit the text and set each
  section. A slide you empty is not saved. Then **Create new song**, or add the slides to the end of
  the selected song. Nothing on the screens changes until you show a slide.

What was pasted stays in the box until it is saved or the page is reloaded. Projecting most songs needs
a licence; the app does not add copyright lines, so type the notice and your licence number on a slide
if your licence asks for them.

## Backgrounds and text style

Two more panels open from the bar at the bottom of the control panel. Both apply to the selected song, and
if that song is on screen the change shows at once.

- **Text style**: separately for the Main and Singers displays: font, text size, text color,
  alignment, vertical position, bold, and outline/shadow strength (to keep text readable over a
  bright video). Singers also has a background color (default black). Every change shows in a preview
  right away and reaches the live displays a moment later; there is no Save button. Text size is a
  percentage of the screen height, so it looks the same at 1080p and 4K.
- **Backgrounds**: the shared library of background videos. Click a tile to use it for the song, or
  **None (black)**. Upload (mp4 or webm, up to `MAX_VIDEO_MB`, with a progress bar and Cancel that stay
  in view if you close the panel), preview, rename, and delete. Deleting asks first and warns if songs
  use the video or it is on the Main display right now; those songs then go back to no video. Files
  are stored in `DATA_DIR/videos` and checked on upload (type and contents).

## Design

The interface uses one set of design tokens (`client/src/tokens.css`) for color, type, space, radius, shadow and motion, in light and dark. [DESIGN.md](DESIGN.md) describes the tokens and components, and [PRODUCT.md](PRODUCT.md) the product context behind them. The font (Inter) is bundled with the app, so nothing loads from outside your server.

## Turning on the password

By default the app is open, which is fine on your own laptop. For a public Railway URL, set the
`APP_PASSWORD` environment variable (Railway: service **Variables** tab â†’ add `APP_PASSWORD`).
The control panel then asks for it, and every API call except `/healthz` is refused without it.
The login is remembered for 30 days in that browser. Changing the password signs everyone out.
Leave `APP_PASSWORD` unset locally to run without a login.

## Run locally

```bash
npm install
npm run dev              # server on :3000, Vite dev client on :5173 (the defaults work as they are)
```

Open http://localhost:5173 in dev. For a production-style run:

```bash
npm run build
npm start                # everything on http://localhost:3000
```

Other scripts: `npm run lint`, `npm test`, `npm run typecheck`, and `npm run fixtures` (rebuilds the
sample PowerPoint file `tests/fixtures/sample.pptx` used by the parser tests).

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on. Railway sets this automatically. |
| `DATA_DIR` | `RAILWAY_VOLUME_MOUNT_PATH`, else `./data` | Where the database and uploaded videos live. |
| `APP_PASSWORD` | unset (open) | Optional shared password for the control panel and API. |
| `MAX_VIDEO_MB` | `500` | Largest background video you can upload, in megabytes. |

To change a setting locally, create a `.env` file in the project folder with one `NAME=value` per
line (for example `APP_PASSWORD=mypassword`). `npm run dev` reads it automatically, and git ignores
it. `npm start` does not read `.env`, so set the variables in your terminal instead.

The two display pages and the video files (`/media/...`) are always open, because the TV windows
need them without logging in. They only show what is on screen, and cannot change anything.

## Health check

`GET /healthz` returns `200 {"status":"ok",...}` when the data folder is writable, and `503`
otherwise. Railway uses it to decide whether a deploy is healthy (configured in `railway.json`).

## Deploy to Railway (summary, full checklist comes at the end)

1. Push this repo to GitHub (branch `main`).
2. In Railway: **New Project â†’ Deploy from GitHub repo** and pick the repo. `railway.json`
   tells Railway to build the `Dockerfile` and use `/healthz` as the health check.
3. Add a **Volume** to the service and mount it at `/data`. Railway then provides
   `RAILWAY_VOLUME_MOUNT_PATH=/data` and the app uses it automatically. Without a volume the app
   logs a warning, because data would be lost on each redeploy.
4. Under **Settings â†’ Networking**, generate a public domain.

No secrets are committed. Set variables such as `APP_PASSWORD` in Railway's **Variables** tab, not in the repo.
