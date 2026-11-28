import { useLayoutEffect, useRef } from "react";
import { pageZoom } from "./phone-viewport.ts";

const hideDistance = 12;
const revealDistance = 8;

export function useScrollHeader() {
  const header = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = header.current;
    const scroller = document.scrollingElement;
    const root = document.documentElement;
    if (!element || !scroller) return;

    const position = () => Math.max(0, Math.min(window.scrollY, scroller.scrollHeight - scroller.clientHeight));
    let turningPoint = position();
    let headerHeight = 0;
    let isHidden = false;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = position();
      let next = isHidden;

      // Compare against the last turning point to ignore small scroll reversals.
      const zoom = pageZoom();
      if (y <= headerHeight * zoom) {
        turningPoint = y;
        next = false;
      } else if (isHidden) {
        turningPoint = Math.max(turningPoint, y);
        next = turningPoint - y < revealDistance * zoom;
      } else {
        turningPoint = Math.min(turningPoint, y);
        next = y - turningPoint >= hideDistance * zoom;
      }

      if (next !== isHidden) {
        turningPoint = y;
        isHidden = next;
        element.toggleAttribute("data-scroll-hidden", next);
      }
    };

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const measure = () => {
      headerHeight = element.offsetHeight;
      root.style.setProperty("--site-header-height", `${headerHeight}px`);
      schedule();
    };

    const resize = new ResizeObserver(measure);
    resize.observe(element);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });

    return () => {
      window.removeEventListener("scroll", schedule);
      resize.disconnect();
      cancelAnimationFrame(frame);
      element.removeAttribute("data-scroll-hidden");
      root.style.removeProperty("--site-header-height");
    };
  }, []);

  return header;
}
