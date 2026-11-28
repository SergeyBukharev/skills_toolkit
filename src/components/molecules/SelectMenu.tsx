import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { pageZoom } from "../../lib/phone-viewport.ts";
import "./SelectMenu.css";

type Option<T extends string> = { value: T; label: string; searchText?: string };

const normalize = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();

export function SelectMenu<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled = false,
  className,
  icon,
  variant = "inline",
  describedBy,
  invalid,
  monospace = false,
  menuWidth = 220,
}: {
  id?: string;
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  icon?: ReactNode;
  variant?: "inline" | "field";
  describedBy?: string;
  invalid?: boolean;
  monospace?: boolean;
  menuWidth?: number;
}) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const listId = `${triggerId}-options`;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({ query: "", at: 0 });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const open = activeIndex !== null && options.length > 0 && !disabled;
  const active = Math.min(activeIndex ?? selectedIndex, options.length - 1);
  const nativePopover = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    search.current = { query: "", at: 0 };
    setActiveIndex(null);
  }

  function choose(index: number) {
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    close();
  }

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const popup = list.current;
    if (!open || !anchor || !popup) return;

    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const zoom = popup.currentCSSZoom ?? pageZoom();
      const inset = 8 * zoom;
      const left = (viewport?.offsetLeft ?? 0) + inset;
      const right = left + (viewport?.width ?? document.documentElement.clientWidth) - 2 * inset;
      const top = (viewport?.offsetTop ?? 0) + inset;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 2 * inset;
      if (rect.bottom <= top || rect.top >= bottom) {
        close();
        return;
      }
      const gap = 5 * zoom;
      const below = bottom - rect.bottom - gap;
      const above = rect.top - top - gap;
      const opensAbove = below < 240 * zoom && above > below;
      const width = Math.min(Math.max(menuWidth * zoom, rect.width), right - left);
      popup.style.left = `${Math.max(left, Math.min(rect.left, right - width)) / zoom}px`;
      popup.style.top = `${(opensAbove ? rect.top - gap : rect.bottom + gap) / zoom}px`;
      popup.style.width = `${width / zoom}px`;
      popup.style.maxHeight = `${Math.max(1, Math.min((opensAbove ? above : below) / zoom, 360))}px`;
      popup.dataset.above = String(opensAbove);
    };

    const dismiss = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !anchor.contains(target) && !popup.contains(target)) close();
    };
    const reposition = (event: Event) => {
      if (event.target instanceof Node && popup.contains(event.target)) return;
      place();
    };
    const viewport = window.visualViewport;
    if (nativePopover) popup.showPopover();
    place();
    window.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("scroll", reposition, { capture: true, passive: true });
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      if (nativePopover && popup.matches(":popover-open")) popup.hidePopover();
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [menuWidth, nativePopover, open]);

  useLayoutEffect(() => {
    if (!open) return;
    const popup = list.current;
    const option = popup?.children[active] as HTMLElement | undefined;
    if (!popup || !option) return;
    const bottom = option.offsetTop + option.offsetHeight - popup.clientHeight;
    if (option.offsetTop < popup.scrollTop) popup.scrollTop = option.offsetTop;
    else if (bottom > popup.scrollTop) popup.scrollTop = bottom;
  }, [active, open]);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    switch (key) {
      case "Escape":
        if (!open) return;
        event.stopPropagation();
        close();
        break;
      case "Tab":
        if (open) choose(active);
        return;
      case "Enter":
      case " ":
        if (open) choose(active);
        else setActiveIndex(selectedIndex);
        break;
      case "ArrowDown":
        setActiveIndex(open ? Math.min(active + 1, options.length - 1) : selectedIndex);
        break;
      case "ArrowUp":
        if (open && event.altKey) choose(active);
        else setActiveIndex(open ? Math.max(0, active - 1) : selectedIndex);
        break;
      case "Home":
        setActiveIndex(0);
        break;
      case "End":
        setActiveIndex(options.length - 1);
        break;
      case "PageDown":
      case "PageUp":
        if (!open) return;
        setActiveIndex(Math.max(0, Math.min(options.length - 1, active + (key === "PageDown" ? 8 : -8))));
        break;
      default: {
        if (key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
        const typed = normalize(key);
        const now = performance.now();
        const previous = now - search.current.at < 650 ? search.current.query : "";
        const single = !previous || [...previous].every((letter) => letter === typed);
        const query = single ? typed : previous + typed;
        search.current = { query: previous + typed, at: now };
        const start = single ? active + 1 : active;
        for (let offset = 0; offset < options.length; offset += 1) {
          const index = (start + offset) % options.length;
          const option = options[index];
          if (normalize(option.label).startsWith(query) || (option.searchText && normalize(option.searchText).startsWith(query))) {
            setActiveIndex(index);
            break;
          }
        }
      }
    }
    event.preventDefault();
  }

  return (
    <>
      <button
        className={["select-menu", className].filter(Boolean).join(" ")}
        type="button"
        ref={trigger}
        id={triggerId}
        role="combobox"
        aria-label={`${label}: ${options[selectedIndex]?.label ?? value}`}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        data-variant={variant}
        data-monospace={monospace}
        disabled={disabled || options.length === 0}
        onBlur={close}
        onClick={() => open ? close() : setActiveIndex(selectedIndex)}
        onKeyDown={handleKey}
      >
        {icon}
        <span className="select-menu__value">{options[selectedIndex]?.label ?? value}</span>
        <ChevronDown className="select-menu__chevron" size={14} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="select-menu__list"
          data-monospace={monospace}
          popover={nativePopover ? "manual" : undefined}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <div
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={index === selectedIndex}
              data-active={index === active}
              className="select-menu__option"
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              {index === selectedIndex && <Check size={15} aria-hidden="true" />}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
