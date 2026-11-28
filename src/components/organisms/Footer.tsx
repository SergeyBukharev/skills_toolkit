import { ArrowRight, ArrowUp } from "lucide-react";
import type { CSSProperties } from "react";
import { pageHref, type Page } from "../../lib/routes.ts";
import "./Footer.css";

const sparks = [
  [3, 72, -9], [9, 31, 11], [16, 87, 7], [22, 25, -12],
  [29, 70, -7], [36, 21, 7], [43, 82, 12], [50, 40, -9],
  [57, 70, 6], [64, 31, 11], [72, 78, -9], [80, 24, 9],
  [86, 68, -8], [94, 37, 8], [97, 83, -10],
];

const text = {
  ru: {
    navigation: "Навигация в подвале",
    create: "Конструктор",
    templates: "Шаблоны",
    library: "Библиотека",
    guide: "Руководство",
    top: "Наверх",
  },
  en: {
    navigation: "Footer navigation",
    create: "Builder",
    templates: "Templates",
    library: "Library",
    guide: "Guide",
    top: "Back to top",
  },
};

export function Footer({
  language = "ru",
  showTemplates = true,
}: {
  language?: "ru" | "en";
  showTemplates?: boolean;
}) {
  const copy = text[language];
  const base = import.meta.env.BASE_URL;
  const links: { route: Page; label: string }[] = [
    { route: "create", label: copy.create },
    ...(showTemplates ? [{ route: "templates" as const, label: copy.templates }] : []),
    { route: "library", label: copy.library },
    { route: "guide", label: copy.guide },
  ];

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
        <a className="toolkit-footer__brand" href={pageHref("create", location.pathname, base)} aria-label="Skills Toolkit">
          <span className="toolkit-footer__particles" aria-hidden="true">
            {sparks.map(([x, y, drift], index) => (
              <span key={x} style={{
                "--spark-x": `${x}%`,
                "--spark-y": `${y}%`,
                "--spark-drift": `${drift}px`,
                "--spark-delay": `${index * 24}ms`,
              } as CSSProperties} />
            ))}
          </span>
          <span className="toolkit-footer__mark" aria-hidden="true">
            <img
              className="toolkit-footer__glyph"
              src={`${base}logo.svg`}
              alt=""
              width="64"
              height="64"
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="toolkit-footer__wordmark" aria-hidden="true">
            <span className="toolkit-footer__brand-heavy">skills</span><span className="toolkit-footer__brand-light">toolkit</span>
          </span>
          <img
            className="toolkit-footer__mascot"
            src={`${base}footer-subagent.svg`}
            alt=""
            width="96"
            height="96"
            loading="lazy"
            decoding="async"
          />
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
        {language === "ru" ? "Вдохновлено " : "Inspired by "}
        <a href="https://drams.framer.website/" target="_blank" rel="noreferrer">
          Drams
        </a>
        {language === "ru" ? " и Дитером Рамсом." : " and Dieter Rams."}
      </p>
    </footer>
  );
}
