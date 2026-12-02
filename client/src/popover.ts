/** Helpers for the native popover API (menus and the Live details panel). */

type PopoverToggle = { togglePopover(options?: { source?: Element }): boolean };

/** Open or close a popover. `source` lets the browser treat the trigger as its invoker. */
export function togglePopoverFrom(popover: HTMLElement, source: HTMLElement) {
  (popover as unknown as PopoverToggle).togglePopover({ source });
}

/** True where CSS anchor positioning works, so menus can be tethered to their trigger in CSS. */
export const supportsAnchors = (): boolean => typeof CSS !== "undefined" && CSS.supports("anchor-name", "--a");

/**
 * Where CSS anchor positioning is missing, place the popover just under its trigger with a
 * little script. Where it exists this does nothing and the stylesheet positions it.
 */
export function placePopover(trigger: HTMLElement, popover: HTMLElement, align: "start" | "end" = "start") {
  if (supportsAnchors()) return;
  const rect = trigger.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popover;
  const left = align === "end" ? rect.right - width : rect.left;
  const below = rect.bottom + 4;
  const top = below + height > window.innerHeight ? Math.max(8, rect.top - 4 - height) : below;
  popover.style.inset = "auto";
  popover.style.margin = "0";
  popover.style.left = `${Math.min(Math.max(8, left), window.innerWidth - width - 8)}px`;
  popover.style.top = `${top}px`;
}
