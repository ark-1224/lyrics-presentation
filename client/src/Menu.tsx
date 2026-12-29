import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { placePopover, togglePopoverFrom } from "./popover";

export interface MenuItem {
  label: string;
  icon?: IconName;
  /** The quiet red style for something that deletes. */
  danger?: boolean;
  onSelect: () => void;
}

interface Props {
  /** Names both the "more" button and the menu, e.g. "Actions for Amazing Grace". */
  label: string;
  items: MenuItem[];
  /** Words on the button, instead of the "more" icon. */
  text?: string;
  className?: string;
}

/**
 * A "more actions" menu on the native popover API: Esc, light dismiss and focus return come
 * from the browser; arrow keys, Home and End are handled here. A pointer click opens the menu
 * and leaves focus on the button; Enter, Space or the arrow keys move focus into it.
 */
export function Menu({ label, items, text, className = "" }: Props) {
  const anchor = `--menu-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const enter = useRef<"first" | "last" | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = popover.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      const isOpen = (e as Event & { newState?: string }).newState === "open";
      setOpen(isOpen);
      if (!isOpen) return;
      if (trigger.current) placePopover(trigger.current, el, "end");
      const buttons = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]')];
      (enter.current === "last" ? buttons.at(-1) : enter.current === "first" ? buttons[0] : null)?.focus();
      enter.current = null;
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    // detail is 0 for a keyboard "click" (Enter or Space): those enter the menu, a pointer does not.
    enter.current = e.detail === 0 ? "first" : null;
    if (popover.current) togglePopoverFrom(popover.current, e.currentTarget);
  }

  function onTriggerKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const el = popover.current;
    if (!el) return;
    enter.current = e.key === "ArrowUp" ? "last" : "first";
    if (el.matches(":popover-open")) {
      const buttons = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]')];
      (enter.current === "last" ? buttons.at(-1) : buttons[0])?.focus();
      enter.current = null;
    } else {
      togglePopoverFrom(el, e.currentTarget);
    }
  }

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (e.key === "ArrowDown") next = (at + 1) % buttons.length;
    else if (e.key === "ArrowUp") next = (at - 1 + buttons.length) % buttons.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = buttons.length - 1;
    else if (e.key === "Tab") popover.current?.hidePopover();
    if (next !== null) {
      e.preventDefault();
      buttons[next]?.focus();
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`menu-trigger${text ? "" : " ghost icon"} ${className}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        data-own-keys
        style={{ anchorName: anchor } as CSSProperties}
        onClick={toggle}
        onKeyDown={onTriggerKey}
      >
        {text ?? <Icon name="more" />}
      </button>
      <div ref={popover} popover="auto" className="menu" role="menu" aria-label={label} data-own-keys style={{ positionAnchor: anchor } as CSSProperties} onKeyDown={onMenuKey}>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`ghost${item.danger ? " danger-text" : ""}`}
            onClick={() => {
              popover.current?.hidePopover();
              item.onSelect();
            }}
          >
            {item.icon && <Icon name={item.icon} />}
            {item.label}
          </button>
        ))}
      </div>
    </>
  );
}
