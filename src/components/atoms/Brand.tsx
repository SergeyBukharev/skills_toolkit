import { useEffect, useRef } from "react";

function settle(mark: HTMLElement | null, from: string, overshoot: string) {
  if (!mark?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  return mark.animate([
    { transform: from },
    { transform: overshoot, offset: 0.46, easing: "ease-in-out" },
    { transform: "translateY(0) rotate(0) scale(0.995)", offset: 0.74 },
    { transform: "none" },
  ], { duration: 320, easing: "cubic-bezier(0.22, 0.72, 0.27, 1)" });
}

export function Brand({
  href = "#",
  language = "ru",
  route,
}: { href?: string; language?: "ru" | "en"; route?: string }) {
  const pivot = useRef<HTMLSpanElement>(null);
  const glyph = useRef<HTMLImageElement>(null);
  const press = useRef<Animation | undefined>(undefined);
  const previousRoute = useRef(route);

  useEffect(() => {
    if (previousRoute.current === route) return;
    previousRoute.current = route;
    const animation = settle(pivot.current, "translateY(2px) rotate(-8deg) scale(.93)", "translateY(-1px) rotate(2deg) scale(1.025)");
    return () => animation?.cancel();
  }, [route]);

  useEffect(() => () => press.current?.cancel(), []);

  return (
    <a
      className="brand"
      href={href}
      aria-label={language === "en" ? "Skills Toolkit home" : "Skills Toolkit — главная"}
      onClick={() => {
        press.current?.cancel();
        press.current = settle(glyph.current, "scale(.88)", "scale(1.07)");
      }}
    >
      <span className="brand__emblem" ref={pivot} aria-hidden="true">
        <img ref={glyph} src={`${import.meta.env.BASE_URL}logo.svg`} width="36" height="36" alt="" />
      </span>
      <span>
        skills<span className="brand__light">toolkit</span>
      </span>
    </a>
  );
}
