# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Church and event teams who run lyrics on screens during a service or gathering. The operator is usually one volunteer at a laptop or desktop (confirmed by the owner), in a dim room, glancing between the control panel and the sanctuary. Singers read lyrics from a second screen. Inferred, not confirmed: the operator is often not a designer or developer and may be new to the tool, and a typical session runs 60 to 90 minutes with the control panel open the whole time.

## Product Purpose

Lyric Presenter lets one operator control lyrics on a Main display (looping video background with lyrics on top) and a Singers display (lyrics only), kept in sync over a WebSocket. Success is a service where the operator never loses their place: the right slide is on screen, jumping to a chorus or any slide takes one action, and nothing needs fixing mid-song.

## Positioning

One browser tab controls two independent display windows, so it runs on whatever laptop and TV are already in the room, with no installed software and no per-seat licence. Songs are plain text slides with section labels (Verse, Chorus, Bridge, custom names), and the operator can assign number-key hotkeys to sections.

## Operating Context

- A control panel at `/control`, a landing page at `/`, and two display pages at `/display/main` and `/display/singers`, each opened in its own window and dragged onto a TV.
- Optional shared password (`APP_PASSWORD`) for the control panel and API.
- Deployed to Railway as one Node process; data (SQLite) and videos live on a mounted volume.
- Presentations can be imported from PowerPoint (.pptx), text and speaker notes only.

## Capabilities and Constraints

- Features that must keep working: presentations and slides CRUD with autosave, drag reordering, section labels with custom names and rename-all, live controls (next, previous, blank, jump to slide, jump to section), keyboard shortcuts (arrows, Space, PgUp/PgDn, B, /, Esc), search for songs and slides, per-presentation styling for both displays, a shared video library, PowerPoint import with a review screen, optional password login, and light and dark themes that follow the operating system.
- Display rendering (video crossfade, lyric fade, container-relative text size) is not part of the UI redesign.
- Stack: Node 22, TypeScript, Express, React 19 with Vite, SQLite. No UI library; the styling is plain CSS.
- Open decision, recorded not invented: no screen reader pass has been run yet.

## Brand Commitments

- Name: Lyric Presenter.
- Logo: a navy tile with a gold chapel arch and cross framing three lines of lyrics (client/src/Logo.tsx, client/public/favicon.svg). The mark inverts on dark backgrounds.
- Voice: plain, sentence case, names things by what the operator recognizes (Control panel, Go live, Blank).

## Evidence on Hand

- A working app and its README. No testimonials, customers or usage numbers exist; do not invent them.
- Demo content used for design review is public-domain hymn text (Amazing Grace, Doxology).

## Product Principles

1. The live moment comes first: the controls needed during a song stay visible and reachable without scrolling.
2. One obvious action per screen. Everything else is quieter.
3. Never surprise the operator on air: destructive actions explain what is lost, and nothing on the displays changes without a deliberate action.
4. Familiar over clever: standard controls and patterns, labelled in the operator's own words.
5. Accessible by default: keyboard first, readable in a dim room, usable on a tablet.

## Accessibility & Inclusion

Target WCAG 2.1 AA: 4.5:1 text contrast, 3:1 for control boundaries and focus, full keyboard operation, visible focus, reduced-motion support, no meaning carried by color alone.
