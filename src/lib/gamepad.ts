type Direction = "up" | "down" | "left" | "right";
type Point = { x: number; y: number };

export function gamepadDirection(
  buttons: readonly { pressed: boolean }[],
  axes: readonly number[],
): Direction | null {
  const directions = ["up", "down", "left", "right"] as const;
  const pad = directions.find((_, index) => buttons[12 + index]?.pressed);
  if (pad) return pad;
  const [x = 0, y = 0] = axes;
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.55) return null;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "left" : "right";
  return y < 0 ? "up" : "down";
}

export function spatialCandidate(
  origin: Point,
  candidates: Point[],
  direction: Direction,
) {
  const vertical = direction === "up" || direction === "down";
  const sign = direction === "up" || direction === "left" ? -1 : 1;
  let best = -1;
  let distance = Infinity;
  candidates.forEach((point, index) => {
    const dx = point.x - origin.x;
    const dy = point.y - origin.y;
    const forward = (vertical ? dy : dx) * sign;
    const sideways = Math.abs(vertical ? dx : dy);
    if (forward <= 2) return;
    const score = forward + sideways * 2.4 + sideways ** 2 / forward;
    if (score < distance) {
      distance = score;
      best = index;
    }
  });
  return best;
}

const interactive = [
  "a[href]", "button", "summary", "input:not([type=hidden])",
  "textarea", "select", "[contenteditable=true]", "[tabindex]",
].join(",");

function getActiveOverlay() {
  const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
  if (dialog) return dialog;
  return typeof HTMLElement.prototype.hidePopover === "function"
    ? document.querySelector<HTMLElement>(":popover-open")
    : null;
}

function focusable(scope: ParentNode) {
  return [...scope.querySelectorAll<HTMLElement>(interactive)].filter(
    (item) => (item.tabIndex >= 0 || item.matches('[role="tab"]')) &&
      !item.matches(":disabled,[aria-disabled=true]") &&
      !item.closest("[inert], [aria-hidden=true]") &&
      item.getClientRects().length > 0 &&
      getComputedStyle(item).visibility === "visible",
  );
}

function center(element: Element): Point {
  const bounds = element.getBoundingClientRect();
  return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
}

export function installGamepadNavigation(onBack: () => void) {
  if (typeof navigator.getGamepads !== "function") return () => {};
  let frame = 0;
  let held: Direction | null = null;
  let nextMove = 0;
  let lastPad = -1;
  let previousA = false;
  let previousB = false;
  let editing: HTMLSelectElement | null = null;

  function stopEditing() {
    editing?.removeAttribute("data-gamepad-select");
    editing = null;
  }

  function handleComboboxKey(key: string) {
    const active = document.activeElement;
    if (!active?.matches('[role="combobox"][aria-expanded="true"]')) return false;
    active.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    return true;
  }

  function move(direction: Direction) {
    if (editing) {
      const step = direction === "up" || direction === "left" ? -1 : 1;
      const options = [...editing.options];
      let index = editing.selectedIndex + step;
      while (options[index]?.disabled || options[index]?.closest("optgroup[disabled]")) index += step;
      if (options[index]) {
        editing.selectedIndex = index;
        editing.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    if (handleComboboxKey(direction === "down" || direction === "right" ? "ArrowDown" : "ArrowUp")) return;
    const overlay = getActiveOverlay();
    const items = focusable(overlay ?? document);
    const origin = document.activeElement;
    let next = items[0];
    if (origin && items.some((item) => item === origin)) {
      const index = spatialCandidate(center(origin), items.map(center), direction);
      next = items[index];
    } else if (!overlay && origin?.tagName === "MAIN") {
      next = items.find((item) => origin.contains(item)) ?? next;
    }
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function confirm() {
    if (handleComboboxKey("Enter")) return;
    const active = document.activeElement;
    if (active instanceof HTMLSelectElement) {
      if (editing) stopEditing();
      else {
        editing = active;
        editing.dataset.gamepadSelect = "";
      }
    } else if (active instanceof HTMLElement && active.matches(interactive) &&
      !active.matches(":disabled,[aria-disabled=true]")) active.click();
  }

  function back() {
    if (editing) {
      stopEditing();
      return;
    }
    if (handleComboboxKey("Escape")) return;
    const overlay = getActiveOverlay();
    if (overlay instanceof HTMLDialogElement) {
      if (typeof overlay.requestClose === "function") overlay.requestClose();
      else if (overlay.dispatchEvent(new Event("cancel", { cancelable: true }))) overlay.close();
    } else if (overlay) {
      overlay.hidePopover();
    } else onBack();
  }

  function readPads() {
    try {
      return [...navigator.getGamepads()].find((pad) => pad?.connected && pad.mapping === "standard");
    } catch {
      return undefined;
    }
  }

  function poll(now: number) {
    frame = 0;
    const pad = readPads();
    if (!pad || document.hidden) {
      lastPad = -1;
      held = null;
      stopEditing();
      return;
    }
    const direction = gamepadDirection(pad.buttons, pad.axes);
    const a = Boolean(pad.buttons[0]?.pressed);
    const b = Boolean(pad.buttons[1]?.pressed);
    if (document.activeElement !== editing) stopEditing();
    if (document.hasFocus() && lastPad === pad.index) {
      if (direction || a && !previousA || b && !previousB)
        document.documentElement.dataset.focusInput = "gamepad";
      if (direction && (direction !== held || now >= nextMove)) {
        move(direction);
        nextMove = now + (direction === held ? 110 : 280);
      }
      if (b && !previousB) back();
      else if (a && !previousA) confirm();
    }
    held = direction;
    previousA = a;
    previousB = b;
    lastPad = pad.index;
    frame = requestAnimationFrame(poll);
  }

  function start() {
    if (!frame && !document.hidden && readPads()) frame = requestAnimationFrame(poll);
  }
  window.addEventListener("gamepadconnected", start);
  document.addEventListener("visibilitychange", start);
  start();
  return () => {
    cancelAnimationFrame(frame);
    stopEditing();
    window.removeEventListener("gamepadconnected", start);
    document.removeEventListener("visibilitychange", start);
  };
}
