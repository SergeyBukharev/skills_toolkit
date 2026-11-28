import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Flame, RotateCcw } from "lucide-react";
import type { Language } from "../../lib/preferences.ts";
import { Button } from "../atoms/Button.tsx";
import type { BurnMark, FireRenderer } from "./terms-fire-shader.ts";

const copy = {
  ru: {
    title: "Огненная проба",
    ignite: "Зажечь",
    replace: "Новый лист",
    hint: "Удерживайте кнопку или пробел. На десктопе можно зажечь лист курсором.",
    note: "Огонь оставляет след на демонстрационной копии.",
    glowing: "Зажигалка горит.",
    charred: "Зажигалка погашена. На копии остался след.",
    extinguished: "Зажигалка погашена.",
    reset: "Демонстрационная копия восстановлена.",
  },
  en: {
    title: "Paper burn test",
    ignite: "Ignite",
    replace: "Fresh sheet",
    hint: "Hold the button or Space. On desktop, you can also press over the paper.",
    note: "The flame leaves a mark on the demonstration copy.",
    glowing: "Lighter lit.",
    charred: "Lighter off. A burn mark remains on the copy.",
    extinguished: "Lighter off.",
    reset: "Demonstration copy restored.",
  },
};

type Point = { x: number; y: number };
type Activation = "stage" | "button" | "keyboard" | "pulse";
const restingPoint = { x: 0.7, y: 0.69 };
const stackLimit = 12;
const maxRadius = 0.47;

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
    const elapsed = Math.min(45, now - lastDraw.current);
    lastDraw.current = now;
    mark(elapsed * 0.00026);
    paint();
    raf.current = requestAnimationFrame(tick);
  }

  function stop() {
    if (!activation.current) return;
    activation.current = null;
    pointerId.current = null;
    cancelAnimationFrame(raf.current);
    window.clearTimeout(pulse.current);
    setLit(false);
    setStatus(marks.current.length ? "charred" : "extinguished");
    paint(true);
  }

  function start(kind: Activation) {
    if (activation.current) return false;
    activation.current = kind;
    if (kind !== "stage") {
      point.current = restingPoint;
      if (stage.current) stage.current.dataset.tracking = "false";
    }
    setLit(true);
    setStatus("glowing");
    lastDraw.current = performance.now();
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
      reduced.current ||
      (activation.current && activation.current !== "stage")
    ) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const inStage = x >= 0 && y >= 0 && x <= bounds.width && y <= bounds.height;
    event.currentTarget.dataset.tracking = String(inStage);
    const sheet = paper.current?.getBoundingClientRect();
    if (!sheet || !inStage) {
      point.current = null;
      return;
    }
    event.currentTarget.style.setProperty("--torch-x", `${x}px`);
    event.currentTarget.style.setProperty("--torch-y", `${y}px`);
    const paperX = (event.clientX - sheet.left) / sheet.width;
    const paperY = (event.clientY - sheet.top) / sheet.height;
    point.current =
      paperX >= 0 && paperY >= 0 && paperX <= 1 && paperY <= 1
        ? { x: paperX, y: paperY }
        : null;
  }

  function hold(event: PointerEvent<HTMLElement>, kind: "stage" | "button") {
    if (event.button !== 0 || !event.isPrimary || !start(kind)) return;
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
          if (activation.current === "stage") point.current = null;
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") return;
          follow(event);
          if (reduced.current) point.current = restingPoint;
          hold(event, "stage");
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={() => { if (activation.current === "stage") stop(); }}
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
        <span className="terms-fire__screw terms-fire__screw--top" />
        <span className="terms-fire__screw terms-fire__screw--bottom" />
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
          <span className="terms-fire__flame" />
          <span className="terms-fire__lighter">
            <span className="terms-fire__lid" />
            <span className="terms-fire__rim" />
            <span className="terms-fire__grip" />
            <span className="terms-fire__metal-mark">ST</span>
          </span>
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
      <p className="terms-fire__hint" id="terms-fire-hint">{text.hint} {text.note}</p>
      <span className="terms-fire__sr-status" role="status">{status && text[status]}</span>
    </section>
  );
}
