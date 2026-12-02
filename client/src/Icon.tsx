import type { ReactNode } from "react";

/** One drawn icon set (16 px grid, 1.75 stroke), so every icon shares the same weight. */
const ICONS = {
  grip: (
    <>
      <circle cx="6" cy="4" r="1" />
      <circle cx="10" cy="4" r="1" />
      <circle cx="6" cy="8" r="1" />
      <circle cx="10" cy="8" r="1" />
      <circle cx="6" cy="12" r="1" />
      <circle cx="10" cy="12" r="1" />
    </>
  ),
  play: <path d="M5 3.5v9l7-4.5z" />,
  prev: <path d="M13 8H3M7 4L3 8l4 4" />,
  next: <path d="M3 8h10M9 4l4 4-4 4" />,
  down: <path d="M4 6l4 4 4-4" />,
  more: (
    <>
      <circle cx="3.5" cy="8" r="1" />
      <circle cx="8" cy="8" r="1" />
      <circle cx="12.5" cy="8" r="1" />
    </>
  ),
  trash: <path d="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.5 8h5l.5-8" />,
  plus: <path d="M8 3v10M3 8h10" />,
  external: <path d="M9 3h4v4M13 3L7.5 8.5M12 9v3.5H3.5V4H7" />,
  keyboard: (
    <>
      <rect x="1.5" y="4" width="13" height="8" rx="1.5" />
      <path d="M4.5 7h.01M7 7h.01M9.5 7h.01M12 7h.01M5 9.5h6" />
    </>
  ),
  x: <path d="M4 4l8 8M12 4l-8 8" />,
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
    </>
  ),
  pencil: <path d="M10.5 3.5l2 2M3 13l.5-2.5L11 3l2 2-7.5 7.5z" />,
  note: (
    <>
      <path d="M4 2.5h5.5L12.5 5.5V13A.5.5 0 0 1 12 13.5H4A.5.5 0 0 1 3.5 13V3A.5.5 0 0 1 4 2.5z" />
      <path d="M9.5 2.5v3h3M5.5 8h5M5.5 10.5h5" />
    </>
  ),
  upload: <path d="M8 11V3M5 6l3-3 3 3M3 13h10" />,
  list: <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

/** Decorative by default: put the accessible name on the button that holds the icon. */
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg className={`icon-svg${name === "grip" ? " filled" : ""}`} viewBox="0 0 16 16" width={size} height={size} aria-hidden focusable="false">
      {ICONS[name]}
    </svg>
  );
}
