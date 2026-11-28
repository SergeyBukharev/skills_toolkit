import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Radar } from "lucide-react";
import { Button } from "../atoms/Button.tsx";
import { pageHref } from "../../lib/routes.ts";
import "./NotFound.css";

type SignalState = "idle" | "scanning" | "found";

const copy = {
  ru: {
    title: "Страница не найдена",
    description: "Разведчик потерял маршрут. Можно подать ему сигнал или вернуться к скиллам.",
    address: "Адрес",
    create: "К конструктору",
    guide: "Руководство",
    send: "Подать сигнал",
    repeat: "Повторить поиск",
    idle: "Связь потеряна",
    scanning: "Поиск сигнала…",
    found: "Сигнал найден. Разведчик на связи.",
  },
  en: {
    title: "Page not found",
    description: "The scout lost the route. You can send it a signal or get back to your skills.",
    address: "Address",
    create: "Open the builder",
    guide: "Read the guide",
    send: "Send a signal",
    repeat: "Scan again",
    idle: "Signal lost",
    scanning: "Scanning for a signal…",
    found: "Signal found. Scout back online.",
  },
};

export function NotFound({
  language = "ru",
  onCreate,
  path,
}: {
  language?: "ru" | "en";
  onCreate: () => void;
  path?: string;
}) {
  const text = copy[language];
  const [state, setState] = useState<SignalState>("idle");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let detachShader: (() => void) | undefined;
    let revision = 0;

    function useMotionPreference() {
      const request = ++revision;
      detachShader?.();
      detachShader = undefined;

      if (!motion.matches && canvas) {
        import("./signal-shader.ts")
          .then(({ attachSignalShader }) => {
            if (request === revision) detachShader = attachSignalShader(canvas);
          })
          .catch(() => {
            // The CSS scope stays visible if the optional shader is unavailable.
          });
      }
    }

    useMotionPreference();
    motion.addEventListener("change", useMotionPreference);
    return () => {
      revision++;
      detachShader?.();
      motion.removeEventListener("change", useMotionPreference);
    };
  }, []);

  useEffect(() => {
    if (state !== "scanning") return;
    const timer = window.setTimeout(() => setState("found"), 700);
    return () => window.clearTimeout(timer);
  }, [state]);

  function scan() {
    if (state === "scanning") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setState(reduced ? "found" : "scanning");
  }

  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="not-found__copy">
        <div className="not-found__error">404</div>
        <h1 id="not-found-title">{text.title}</h1>
        <p className="not-found__description">{text.description}</p>
        <div className="not-found__actions">
          <Button type="button" variant="primary" onClick={onCreate}>
            {text.create}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
          <a className="button button--secondary" href={pageHref("guide", location.pathname, import.meta.env.BASE_URL)}>
            <BookOpen size={17} aria-hidden="true" />
            {text.guide}
          </a>
        </div>
        {path && (
          <p className="not-found__path">
            {text.address} <code title={path}>{path}</code>
          </p>
        )}
      </div>

      <div className="not-found__console" data-state={state}>
        <div className="not-found__scope" aria-hidden="true">
          <div className="not-found__sweep" />
          <canvas ref={canvasRef} className="not-found__shader" data-state={state} />
          <span className="not-found__coordinate">ST / SCOUT–01</span>
          <span className="not-found__crosshair not-found__crosshair--start">+</span>
          <span className="not-found__crosshair not-found__crosshair--end">+</span>
          <div className="not-found__scout">
            <span className="not-found__antenna" />
            <span className="not-found__head">
              <span className="not-found__visor">
                <span className="not-found__eye" />
                <span className="not-found__eye" />
              </span>
            </span>
            <span className="not-found__chassis">
              <span />
            </span>
          </div>
        </div>
        <div className="not-found__controls">
          <div role="status" className="not-found__status">
            <span className="not-found__lamp" aria-hidden="true" />
            {text[state]}
          </div>
          <button
            type="button"
            className="not-found__scan"
            aria-disabled={state === "scanning"}
            onClick={scan}
          >
            <Radar size={18} aria-hidden="true" />
            {state === "found" ? text.repeat : text.send}
          </button>
        </div>
      </div>
    </section>
  );
}
