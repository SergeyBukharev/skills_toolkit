import { ArrowRight, ArrowUp, Send } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { pageHref, type Page } from "../../lib/routes.ts";
import "./Footer.css";

const sparks = [
  [8, 68, -9], [16, 31, 11], [25, 83, 7], [34, 22, -12],
  [47, 76, 12], [58, 24, -9], [69, 80, 6], [81, 38, 11], [92, 65, -8],
];
const brandName = "skillstoolkit";
const copyright = "© Сергей Бухарев · 2006";

const text = {
  ru: {
    navigation: "Навигация в подвале",
    create: "Конструктор",
    templates: "Шаблоны",
    telegram: "Telegram-бот",
    library: "Библиотека",
    guide: "Руководство",
    top: "Наверх",
  },
  en: {
    navigation: "Footer navigation",
    create: "Builder",
    templates: "Templates",
    telegram: "Telegram bot",
    library: "Library",
    guide: "Guide",
    top: "Back to top",
  },
};

export function Footer({ language = "ru" }: { language?: "ru" | "en" }) {
  const copy = text[language];
  const base = import.meta.env.BASE_URL;
  const links: { route: Page; label: string }[] = [
    { route: "create", label: copy.create },
    { route: "templates", label: copy.templates },
    { route: "telegram", label: copy.telegram },
    { route: "library", label: copy.library },
    { route: "guide", label: copy.guide },
  ];
  const brand = useRef<HTMLAnchorElement>(null);
  const wordmark = useRef<HTMLSpanElement>(null);
  const reducedMotion = useRef<MediaQueryList | null>(null);
  const frame = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });

  function resetLetters() {
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = 0;
    wordmark.current?.querySelectorAll<HTMLElement>(".toolkit-footer__letter").forEach((letter) => {
      letter.style.removeProperty("--letter-scale");
    });
  }

  function handlePointerMove(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch" || reducedMotion.current?.matches) return;
    pointer.current = { x: event.clientX, y: event.clientY };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const mark = wordmark.current;
      if (!mark) return;
      const { x, y } = pointer.current;
      const bounds = mark.getBoundingClientRect();
      const radius = Math.max(36, bounds.height * 1.25);
      // Read glyph layout before writing transforms. Scaled bounds never affect the falloff.
      const letters = Array.from(mark.children) as HTMLElement[];
      const scales = letters.map((letter) => {
        const centerX = bounds.left + letter.offsetLeft + letter.offsetWidth / 2;
        const centerY = bounds.top + bounds.height / 2;
        const influence = Math.max(0, 1 - Math.hypot(x - centerX, y - centerY) / radius);
        return (1 + 0.15 * influence ** 2).toFixed(3);
      });
      letters.forEach((letter, index) => letter.style.setProperty("--letter-scale", scales[index]));
    });
  }

  useEffect(() => {
    const link = brand.current;
    if (!link) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.current = preference;
    let inView = typeof IntersectionObserver === "undefined";
    const update = () => {
      const active = inView && !preference.matches && !document.hidden;
      link.toggleAttribute("data-particles-active", active);
      if (!active) resetLetters();
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer?.observe(link);
    document.addEventListener("visibilitychange", update);
    preference.addEventListener("change", update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
      preference.removeEventListener("change", update);
      resetLetters();
    };
  }, []);

  function backToTop() {
    document.querySelector<HTMLElement>(".site-header .brand")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <footer className="toolkit-footer">
      <div className="toolkit-footer__panel">
        <div className="toolkit-footer__utility">
          <nav aria-label={copy.navigation}>
            <ul>
              {links.map(({ route, label }) => (
                <li key={route}>
                  <a href={pageHref(route, location.pathname, base)}>
                    {label}
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <button type="button" className="toolkit-footer__top" onClick={backToTop}>
            <ArrowUp size={16} aria-hidden="true" />
            {copy.top}
          </button>
        </div>
        <a
          className="toolkit-footer__brand"
          ref={brand}
          href={pageHref("create", location.pathname, base)}
          aria-label="Skills Toolkit"
          onPointerMove={handlePointerMove}
          onPointerLeave={resetLetters}
          onPointerCancel={resetLetters}
        >
          <span className="toolkit-footer__particles" aria-hidden="true">
            {sparks.map(([x, y, drift], index) => (
              <span key={x} style={{
                "--spark-x": `${x}%`,
                "--spark-y": `${y}%`,
                "--spark-drift": `${drift}px`,
                "--spark-delay": `${-index * 1.7}s`,
                "--spark-duration": `${11 + (index % 4) * 2}s`,
              } as CSSProperties} />
            ))}
          </span>
          <span className="toolkit-footer__wordmark" ref={wordmark} aria-hidden="true">
            {[...brandName].map((letter, index) => (
              <span
                key={index}
                className={`toolkit-footer__letter${index >= 6 ? " toolkit-footer__brand-light" : ""}`}
              >
                {letter}
              </span>
            ))}
          </span>
        </a>
      </div>
      <p className="toolkit-footer__credit">
        <a href={`${base}guide/`}>
          {language === "ru" ? "Установка SKILL.md" : "Install SKILL.md"}
        </a>
        <span aria-hidden="true"> · </span>
        <a href={pageHref("terms", location.pathname, base)} className="toolkit-footer__terms">
          {language === "ru" ? "Пользовательское соглашение" : "Terms of use"}
        </a>
        <span aria-hidden="true"> · </span>
        <a href={`${base}extension-privacy.html`}>
          {language === "ru" ? "Конфиденциальность" : "Privacy policy"}
        </a>
        <span aria-hidden="true"> · </span>
        {language === "ru" ? "Вдохновлено " : "Inspired by "}
        <a href="https://drams.framer.website/" target="_blank" rel="noreferrer">
          Drams
        </a>
        {language === "ru" ? " и Дитером Рамсом." : " and Dieter Rams."}
      </p>
      <p className="toolkit-footer__copyright">
        <a href="https://t.me/ultraproduct" target="_blank" rel="noreferrer" aria-label={`${copyright} · Telegram`}>
          {copyright}
          <Send size={13} aria-hidden="true" />
        </a>
      </p>
    </footer>
  );
}
