# Design system

Lyric Presenter is an operator console used live, often in a dim room, mostly on a laptop. The interface stays out of the way: one accent color on a neutral base, quiet surfaces, and exact spacing. This file records what the code in `client/src` actually does.

Mode: Operate. Color strategy: Restrained (neutrals plus one accent). Light and dark follow the operating system.

## Where things live

| File | Holds |
|---|---|
| `client/src/tokens.css` | Every token, the base type, and the one skin for buttons and fields |
| `client/src/components.css` | Icons, section labels, badges, menus, dialogs, empty states, banners, link buttons |
| `client/src/app.css` | The control panel: toolbar, Songs and Slides tabs, slide cards, live side, edit list, bottom dock, find lyrics, import, hotkeys, phone layout |
| `client/src/home.css` | The home page, the login screen, the loading note |
| `client/src/display.css` | The display pages and the small previews (always a black screen with white text) |

Nothing outside `tokens.css` defines a color, size or duration literal, apart from the display files, where a screen is black and white by definition.

## Tokens

### Color

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f7f8fa` | `#0d0f14` | Page |
| `--surface` | `#ffffff` | `#14171e` | Cards, bars, fields, dialogs |
| `--surface-2` | `#f1f3f6` | `#1b1f28` | Hover, quiet fills |
| `--line` | `#e3e6ec` | `#262b36` | Dividers and card edges |
| `--line-strong` | `#7b8394` | `#6a7286` | The edge of a control (3:1 or better) |
| `--ink`, `--ink-2`, `--ink-3` | `#12151c`, `#4a5162`, `#5f6677` | `#eceef3`, `#a9afbf`, `#8f96a8` | Primary, secondary and tertiary text (all 4.5:1 or better on every surface) |
| `--accent` | `#2a4bd7` | `#8aa2ff` | Primary action, selection, focus, links |
| `--accent-ink` | `#ffffff` | `#0a1033` | Text on the accent |
| `--accent-soft`, `--accent-line` | `#ebeffe`, `#bcc8f7` | `#1c2547`, `#34437f` | Selected and live backgrounds and edges |
| `--danger`, `--danger-ink` | `#c0271d`, `#ffffff` | `#ff7b72`, `#230807` | Delete and errors only |
| `--success`, `--warn` | `#167a45`, `#8a5300` | `#5fd39a`, `#f2bd5c` | Connected, and the "Blank is on" state |
| `--hue-1` to `--hue-13` | | | Section hues: a dot beside a text label, or a soft tint (18% over `--surface`) behind one |

Rules: red means delete or error and nothing else. "Live" is the accent. A section hue never colors text or a border. A tint always carries the section name in `--ink` (4.5:1 or better in both themes).

### Type

One family, Inter Variable, self-hosted through `@fontsource-variable/inter`, plus the system mono for key caps.

| Token | Size / line | Use |
|---|---|---|
| `--text-xs` | 12 / 16 | Badges, key caps |
| `--text-sm` | 13 / 18 | Secondary text, labels |
| `--text-base` | 14 / 20 | Controls and lists (the default) |
| `--text-md` | 16 / 24 | Lyrics and reading text |
| `--text-lg` | 20 / 28 | Panel and dialog titles |
| `--text-xl` | 28 / 34 | Home and login title |

Weights 400, 500, 600. Sentence case everywhere; no tracked uppercase labels.

### Space, shape, depth, motion

- Space: `--space-1` to `--space-8` = 4, 8, 12, 16, 24, 32, 48, 64 px.
- Radius: `--radius-sm` 6 (controls, chips), `--radius-md` 10 (cards, dialogs), `--radius-full` (pills, dots).
- Shadow: `--shadow-1` resting, `--shadow-2` menus and panels, `--shadow-3` dialogs.
- Motion: `--dur-1` 120 ms, `--dur-2` 200 ms, `--ease`. Color changes always run; movement (menu and dialog open) only under `prefers-reduced-motion: no-preference`.
- Controls: `--control-h` 36 px, `--control-h-sm` 28, `--control-h-lg` 44 for the Live buttons. Under a coarse pointer the default grows to 44.

## Components

- **Button** (`button`, `a.btn`): secondary by default. `.primary` is the one main action on a screen (Next in the Live bar, Go live when nothing is live, Open control panel on the home page). `.ghost` for quiet actions, `.danger` for the confirm button of a delete, `.danger-text` for a destructive menu item, `.sm`, `.lg`, `.icon`, `.link`. States: hover, active, focus-visible, disabled (never an opacity change).
- **Field** (`input`, `select`, `textarea`): one skin, border at `--line-strong`. `:where()` keeps its specificity low so a component can size it.
- **Menu** (`Menu.tsx`): a "more actions" button on the native popover API. A pointer opens it and leaves focus on the button; Enter, Space and the arrow keys move into it. Esc closes and returns focus.
- **Tabs** (`Tabs.tsx`): underline tabs with one tab stop; Left, Right, Home and End move and select. A mouse click does not keep focus, so the arrow keys go on moving slides.
- **Section label** (`SectionLabel.tsx`): hue dot plus text. **Badge**: Live, On screen, On main display, Empty.
- **Dialog**: the native `<dialog>` opened with `showModal()`; the safe choice has focus in confirmations.
- **Empty state** (`EmptyState.tsx`): says what the area is for and holds the next action.
- **Live side** (`LivePanel.tsx`): the right half. An accent header says what is live ("Live on screen" or "Live, main blank"), then the Main preview, Singers preview, next slide, private notes, Previous / Next / Blank main, and the section buttons with their number keys.
- **Slide cards** (`SlideGrid.tsx`): 74 px cards with 6 px gaps (the one place off the spacing scale): number and section on a tinted bar, then two lines. The slide on screen has a 3 px accent outline and an "On screen" badge.
- **Edit list** (`SlideEditor.tsx`): one card per slide with a section-tinted header (drag handle, number, section, save status, Show, up, down, Delete) over lyrics and private notes.
- **Bottom dock** (`Dock.tsx`): a bar along the bottom, closed by default, opening Backgrounds (`VideoManager.tsx`), Text style (`StylePanel.tsx`) or Find lyrics (`FindLyrics.tsx`). A slider, list, color or tick box last used with the mouse gives the arrow keys and Space back to the slides.
- **Find lyrics** (`FindLyrics.tsx`): a search box that opens the web in a new tab, beside a paste box. **Review slides** opens a dialog of two-column slide cards (number, section, Split, Merge with next, text); Esc leaves a text box before it closes the dialog. The splitting and merging rules are in `lyricsReview.ts`.
- **Song list** (`Library.tsx`): search, then rows with a still of the background video, name, slide count, Live badge and menu.

## Patterns

- One primary action per area: Next on the live side, Go live on a song that isn't live. Everything else is secondary or ghost.
- On a laptop the page never scrolls; lists and grids scroll inside their own area. Below 900 px the areas stack and the live buttons pin to the bottom.
- At 600 px and below it is one screen again: live preview, section buttons, then Songs or Slides, with the live buttons pinned and the toolbar and dock under "More".
- Previous, Next and Blank main stay on screen: the previews give up height first.
- Repeated row actions go in a menu, not in a row of small buttons. The edit list is the exception: reordering and deleting are its main job.
- Surfaces are flat and separated by space and hairlines. A card never sits inside a card.
- Anything that changes the live screens takes a deliberate action; destructive actions say what is lost.

## Accessibility targets

WCAG 2.1 AA: 4.5:1 text, 3:1 control borders and focus, keyboard operation for everything, a skip link and a `main` landmark, slide changes announced through a polite live region, reduced motion respected, no meaning carried by color alone. Not yet covered: a pass with a screen reader (NVDA or VoiceOver).
