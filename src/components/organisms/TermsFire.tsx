import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Flame, RotateCcw } from "lucide-react";
import type { Language } from "../../lib/preferences.ts";
import { Button } from "../atoms/Button.tsx";
import type { BurnMark, FireRenderer } from "./terms-fire-shader.ts";

const copy = {
  ru: {
    title: "Проба на копии",
    ignite: "Зажечь",
    replace: "Новый лист",
    hint: "Удерживайте «Зажечь» или пробел. Мышью можно провести по листу с нажатой кнопкой.",
    touchHint: "Удерживайте зажигалку или кнопку «Зажечь».",
    note: "«Новый лист» уберёт след.",
    glowing: "Зажигалка горит.",
    charred: "Зажигалка погашена. На копии остался след.",
    extinguished: "Зажигалка погашена.",
    reset: "Демонстрационная копия восстановлена.",
  },
  en: {
    title: "Try it on a copy",
    ignite: "Ignite",
    replace: "Fresh sheet",
    hint: "Hold Ignite or Space. With a mouse, you can press and move across the sheet.",
    touchHint: "Hold the lighter or the Ignite button.",
    note: "Select Fresh sheet to clear the mark.",
    glowing: "Lighter lit.",
    charred: "Lighter off. A burn mark remains on the copy.",
    extinguished: "Lighter off.",
    reset: "Demonstration copy restored.",
  },
};

type Point = { x: number; y: number };
type Activation = "stage" | "button" | "keyboard" | "pulse";
const restingPoint = { x: 0.67, y: 0.62 };
const stackLimit = 12;
const maxRadius = 0.47;
const renderScales = [1, 0.79, 0.62];

function Lighter() {
  return (
    <svg className="terms-fire__lighter" viewBox="0 0 68 118" fill="none" aria-hidden="true">
      <g className="terms-fire__flame">
        <path d="M34 61c-13 0-20-10-17-22 2-8 8-12 10-20 2 7 5 9 7 11 6-8 7-18 6-27 10 10 15 23 14 34-1 15-8 24-20 24Z" fill="#e95125" />
        <path d="M35 58c-10 0-15-7-13-17 1-6 6-10 8-15 0 6 3 10 6 12 5-6 8-12 8-20 7 10 8 20 6 27-2 8-7 13-15 13Z" fill="#ff9a32" />
        <path d="M35 57c-6 0-9-5-8-10 1-5 5-8 6-12 1 5 3 7 5 8 2-3 4-6 4-11 4 5 6 11 4 16-1 6-5 9-11 9Z" fill="#ffe39a" />
        <path d="M35 57c-4 0-6-3-5-7 1-3 3-5 4-7 1 3 2 4 3 5l3-4c3 7 1 13-5 13Z" fill="#fff7d9" />
      </g>
      <path d="M16 74h36v17H16z" fill="#303436" />
      <path className="terms-fire__lid" d="M17 60h34a5 5 0 0 1 5 5v14H12V65a5 5 0 0 1 5-5Z" fill="#41474a" stroke="#252b2d" />
      <path d="M26 64h16v6H26z" fill="#23292b" />
      <path d="M30 66h8" stroke="#8e9796" />
      <path d="M12 79h44v29a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V79Z" fill="#eaebe4" stroke="#3b4547" />
      <path d="M18 84h32v24H18z" fill="#daddd5" />
      <path d="M24 91h2m-2 5h2m-2 5h2m3-10h2m-2 5h2m-2 5h2" stroke="#8a9695" strokeLinecap="round" />
      <rect x="36" y="89" width="10" height="13" rx="2" fill="#aa401f" />
      <path className="terms-fire__switch" d="M36 94h10v7a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-7Z" fill="#e86e40" />
      <path d="M18 80h32" stroke="#f8f8f1" />
    </svg>
  );
}

export function TermsFire({
  language,
  documentTitle,
  sections,
}: {
  language: Language;
  documentTitle: string;
  sections: { title: string; text: string }[];
}) {
  const text = copy[language];
  const stage = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const igniteButton = useRef<HTMLButtonElement>(null);
  const marks = useRef<BurnMark[]>([]);
  const latestScar = useRef<BurnMark | null>(null);
  const point = useRef<Point | null>(restingPoint);
  const dimensions = useRef({ width: 1, height: 1 });
  const renderer = useRef<FireRenderer | undefined>(undefined);
  const requested = useRef(false);
  const mounted = useRef(false);
  const activation = useRef<Activation | null>(null);
  const pointerId = useRef<number | null>(null);
  const reduced = useRef(false);
  const raf = useRef(0);
  const lastDraw = useRef(0);
  const frameBudget = useRef({ previous: 0, nextDraw: 0, time: 0, samples: 0, scale: 0, reducedRate: false });
  const pulse = useRef(0);
  const [lit, setLit] = useState(false);
  const [hasBurn, setHasBurn] = useState(false);
  const [status, setStatus] = useState<"glowing" | "charred" | "extinguished" | "reset">();

  function paint(setFallback = false) {
    if (!reduced.current) {
      renderer.current?.draw(
        marks.current,
        activation.current ? point.current : null,
        lastDraw.current * 0.001,
      );
    }
    const latest = latestScar.current;
    if (latest && paper.current && (setFallback || reduced.current || canvas.current?.dataset.ready !== "true")) {
      paper.current.style.setProperty("--scar-x", `${latest.x * 100}%`);
      paper.current.style.setProperty("--scar-y", `${latest.y * 100}%`);
      paper.current.style.setProperty("--scar-r", `${latest.radius * dimensions.current.height}px`);
    }
  }

  function measure() {
    if (!paper.current) return;
    dimensions.current = {
      width: Math.max(1, paper.current.clientWidth),
      height: Math.max(1, paper.current.clientHeight),
    };
    if (stage.current) {
      stage.current.style.setProperty("--park-x", `${paper.current.offsetLeft + dimensions.current.width * restingPoint.x}px`);
      stage.current.style.setProperty("--park-y", `${paper.current.offsetTop + dimensions.current.height * restingPoint.y}px`);
    }
    renderer.current?.resize(dimensions.current.width, dimensions.current.height);
    paint();
  }

  function mark(amount: number) {
    const contact = point.current;
    if (!contact) return;
    const aspect = dimensions.current.width / dimensions.current.height;
    let nearest: BurnMark | undefined;
    let distance = Infinity;
    for (const scar of marks.current) {
      const gap = Math.hypot((scar.x - contact.x) * aspect, scar.y - contact.y);
      if (gap < distance) {
        nearest = scar;
        distance = gap;
      }
    }
    if (!nearest || (distance > 0.10 && marks.current.length < stackLimit)) {
      if (!marks.current.length) setHasBurn(true);
      nearest = { ...contact, radius: 0.018 };
      marks.current.push(nearest);
    }
    nearest.radius = Math.min(maxRadius, nearest.radius + amount);
    latestScar.current = nearest;
  }

  function tick(now: number) {
    if (!activation.current) return;
    const budget = frameBudget.current;
    const webglReady = canvas.current?.dataset.ready === "true";
    if (renderer.current && webglReady && budget.previous > 0 && !budget.reducedRate) {
      budget.samples += 1;
      budget.time += Math.min(60, now - budget.previous);
      if (budget.samples === 20) {
        const average = budget.time / budget.samples;
        if (average > 20 && budget.scale < renderScales.length - 1) {
          budget.scale += 1;
          renderer.current.setScale(renderScales[budget.scale]);
        } else if (average > 26) {
          budget.reducedRate = true;
        }
        budget.samples = 0;
        budget.time = 0;
      }
    }
    budget.previous = now;
    const drawInterval = budget.reducedRate || !webglReady ? 1_000 / 30 : 0;
    if (!drawInterval || now + 0.8 >= budget.nextDraw) {
      const elapsed = Math.min(50, now - lastDraw.current);
      lastDraw.current = now;
      budget.nextDraw = Math.max(budget.nextDraw + drawInterval, now);
      if (point.current) {
        mark(elapsed * 0.00023);
        paint();
      }
    }
    raf.current = requestAnimationFrame(tick);
  }

  function stop() {
    if (!activation.current) return;
    activation.current = null;
    pointerId.current = null;
    if (stage.current) stage.current.dataset.drawing = "false";
    cancelAnimationFrame(raf.current);
    window.clearTimeout(pulse.current);
    setLit(false);
    setStatus(marks.current.length ? "charred" : "extinguished");
    paint(true);
  }

  function start(kind: Activation) {
    if (activation.current) return false;
    activation.current = kind;
    if (stage.current) stage.current.dataset.drawing = String(kind === "stage");
    if (kind !== "stage") {
      point.current = restingPoint;
      if (stage.current) stage.current.dataset.tracking = "false";
    }
    setLit(true);
    setStatus("glowing");
    lastDraw.current = performance.now();
    frameBudget.current.previous = 0;
    frameBudget.current.nextDraw = lastDraw.current;
    frameBudget.current.samples = 0;
    frameBudget.current.time = 0;
    mark(reduced.current ? 0.15 : 0.024);
    paint();
    if (!reduced.current) {
      raf.current = requestAnimationFrame(tick);
      if (!requested.current) {
        requested.current = true;
        void import("./terms-fire-shader.ts").then(({ createFireRenderer }) => {
          if (!mounted.current || !canvas.current) return;
          renderer.current = createFireRenderer(canvas.current);
          measure();
        }).catch(() => {
          // CSS shows the scorch if the optional renderer cannot load.
        });
      }
    }
    return true;
  }

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      reduced.current = preference.matches;
      if (reduced.current) stop();
      paint();
    };
    const stopIfHidden = () => {
      if (document.hidden) stop();
    };
    mounted.current = true;
    updateMotion();
    measure();
    const resize = new ResizeObserver(measure);
    if (paper.current) resize.observe(paper.current);
    preference.addEventListener("change", updateMotion);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stopIfHidden);
    return () => {
      mounted.current = false;
      activation.current = null;
      requested.current = false;
      cancelAnimationFrame(raf.current);
      window.clearTimeout(pulse.current);
      renderer.current?.dispose();
      renderer.current = undefined;
      resize.disconnect();
      preference.removeEventListener("change", updateMotion);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stopIfHidden);
    };
  }, []);

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (
      event.pointerType !== "mouse" ||
      (activation.current && activation.current !== "stage")
    ) return;
    const sheet = paper.current?.getBoundingClientRect();
    if (!sheet) return;
    const paperX = (event.clientX - sheet.left) / sheet.width;
    const paperY = (event.clientY - sheet.top) / sheet.height;
    const inside = paperX >= 0 && paperY >= 0 && paperX <= 1 && paperY <= 1;
    const wasOnPaper = Boolean(point.current);
    point.current = inside ? { x: paperX, y: paperY } : null;
    const tracking = String(inside && !reduced.current);
    if (event.currentTarget.dataset.tracking !== tracking) event.currentTarget.dataset.tracking = tracking;
    if (!inside) {
      if (wasOnPaper && activation.current === "stage") paint();
      return;
    }
    if (reduced.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--torch-x", `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty("--torch-y", `${event.clientY - bounds.top}px`);
  }

  function hold(event: PointerEvent<HTMLElement>, kind: "stage" | "button") {
    if (event.button !== 0 || !event.isPrimary || !start(kind)) return;
    if (event.currentTarget !== igniteButton.current) event.preventDefault();
    pointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function release(event: PointerEvent<HTMLElement>) {
    if (pointerId.current === event.pointerId) stop();
  }

  function reset() {
    marks.current = [];
    latestScar.current = null;
    stop();
    setHasBurn(false);
    setStatus("reset");
    paint();
    igniteButton.current?.focus({ preventScroll: true });
  }

  return (
    <section className="terms-fire" aria-labelledby="terms-fire-heading">
      <h2 id="terms-fire-heading">{text.title}</h2>
      <div
        className="terms-fire__stage"
        ref={stage}
        data-lit={lit}
        data-burned={hasBurn}
        aria-hidden="true"
        onPointerMove={follow}
        onPointerLeave={() => {
          if (stage.current) stage.current.dataset.tracking = "false";
          if (activation.current === "stage") {
            point.current = null;
            paint();
          }
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") return;
          follow(event);
          if (point.current) hold(event, "stage");
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onDragStart={(event) => event.preventDefault()}
        onContextMenu={(event) => {
          event.preventDefault();
          if (activation.current === "stage") stop();
        }}
      >
        <div className="terms-fire__paper" ref={paper} aria-hidden="true">
          <div className="terms-fire__print">
            <span>Skills Toolkit</span>
            <strong>{documentTitle}</strong>
            {sections.map((section) => <p key={section.title}>{section.text}</p>)}
          </div>
          <div className="terms-fire__scorch" />
          <canvas className="terms-fire__shader" ref={canvas} />
        </div>
        <div
          className="terms-fire__torch"
          onPointerDown={(event) => {
            if (event.pointerType === "touch") hold(event, "button");
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(event) => { if (activation.current === "button") event.preventDefault(); }}
        >
          <Lighter />
          <span className="terms-fire__grab" />
        </div>
      </div>
      <div className="terms-fire__controls">
        <button
          type="button"
          ref={igniteButton}
          className="button button--primary terms-fire__ignite"
          data-lit={lit}
          aria-describedby="terms-fire-hint"
          onPointerDown={(event) => hold(event, "button")}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(event) => { if (activation.current === "button") event.preventDefault(); }}
          onBlur={() => { if (activation.current === "keyboard") stop(); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") stop();
            if (event.key !== " ") return;
            event.preventDefault();
            if (!event.repeat) start("keyboard");
          }}
          onKeyUp={(event) => {
            if (event.key !== " ") return;
            event.preventDefault();
            if (activation.current === "keyboard") stop();
          }}
          onClick={(event) => {
            if (event.detail === 0 && start("pulse")) {
              pulse.current = window.setTimeout(stop, reduced.current ? 60 : 650);
            }
          }}
        >
          <Flame size={17} aria-hidden="true" />
          {text.ignite}
        </button>
        <Button type="button" disabled={!hasBurn} onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" />
          {text.replace}
        </Button>
      </div>
      <p className="terms-fire__hint" id="terms-fire-hint">
        <span className="terms-fire__mouse-hint">{text.hint}</span>
        <span className="terms-fire__touch-hint">{text.touchHint}</span>{" "}
        {text.note}
      </p>
      <span className="terms-fire__sr-status" role="status">{status && text[status]}</span>
    </section>
  );
}
