import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { Flame } from "lucide-react";
import type { Language } from "../../lib/preferences.ts";
import { createAsh } from "./terms-ash.ts";
import { createBurnModel, type BurnPoint } from "./terms-burn-model.ts";
import { createFireAudio } from "./terms-fire-audio.ts";
import type { FireRenderer, TorchRenderer } from "./terms-fire-shader.ts";

const copy = {
  ru: {
    demo: "Демонстрационная копия соглашения",
    ignite: "Удерживайте, чтобы зажечь",
    reset: "Новый лист",
    lit: "Зажигалка горит.",
    smolder: "Бумага продолжает гореть.",
    spent: "Лист сгорел. Кнопка с огоньком восстановит копию.",
    fresh: "Копия восстановлена.",
  },
  en: {
    demo: "Demonstration copy of the terms",
    ignite: "Hold to ignite",
    reset: "Fresh sheet",
    lit: "Lighter lit.",
    smolder: "The paper is still burning.",
    spent: "The sheet has burned. Use the flame button for a fresh copy.",
    fresh: "Copy restored.",
  },
};

type Activation = "stage" | "button" | "keyboard" | "pulse";
type Status = "lit" | "smolder" | "spent" | "fresh";
const restingPoint = { x: 0.62, y: 0.65 };
const maximumFrame = 1 / 24;

function Lighter() {
  const plume = useId();
  const core = useId();
  return (
    <svg className="terms-fire__lighter" viewBox="0 0 68 118" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={plume} x1="34" y1="3" x2="34" y2="61" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ec5422" stopOpacity="0.44" />
          <stop offset=".45" stopColor="#ff8731" />
          <stop offset=".72" stopColor="#ffc16c" />
          <stop offset="1" stopColor="#4e89f1" />
        </linearGradient>
        <linearGradient id={core} x1="34" y1="27" x2="34" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffd382" stopOpacity="0.36" />
          <stop offset=".58" stopColor="#fff0bd" />
          <stop offset="1" stopColor="#d3f2ff" />
        </linearGradient>
      </defs>
      <g className="terms-fire__flame">
        <path d="M34 61c-11 0-17-8-15-19 2-8 9-14 11-22 1 5 3 8 5 11 4-7 6-17 5-27 8 10 13 21 13 33 0 14-7 24-19 24Z" fill={`url(#${plume})`} />
        <path d="M35 58c-7 0-11-5-9-12 1-5 6-9 7-15 0 5 3 8 4 10 3-4 5-8 6-14 3 6 6 12 5 17-1 9-6 14-13 14Z" fill={`url(#${core})`} />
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
  const clipId = useId();
  const model = useMemo(createBurnModel, []);
  const ash = useMemo(createAsh, []);
  const stage = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const print = useRef<HTMLDivElement>(null);
  const clip = useRef<SVGPathElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const torchCanvas = useRef<HTMLCanvasElement>(null);
  const lighter = useRef<HTMLDivElement>(null);
  const ashCanvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<FireRenderer | null | undefined>(undefined);
  const torch = useRef<TorchRenderer | null | undefined>(undefined);
  const audio = useRef<ReturnType<typeof createFireAudio>>(undefined);
  const point = useRef<BurnPoint | null>(restingPoint);
  const dimensions = useRef({ x: 0, y: 0, width: 1, height: 1, stageWidth: 1, stageHeight: 1, lighterWidth: 76 });
  const activation = useRef<Activation | null>(null);
  const pointerId = useRef<number | null>(null);
  const buttonHeld = useRef(false);
  const reduced = useRef(false);
  const startTime = useRef(0);
  const run = useRef({ frame: 0, last: 0, frameCount: 0, frameTime: 0, scale: 1, maskProgress: -1 });
  const pulse = useRef(0);
  const completeReported = useRef(false);
  const ensureGraphics = useRef<() => void>(() => {});
  const [lit, setLit] = useState(false);
  const [spent, setSpent] = useState(false);
  const [status, setStatus] = useState<Status>();

  function intensity(now: number) {
    if (!activation.current || !point.current) return 0;
    return 0.14 + 0.86 * (1 - Math.exp(-(now - startTime.current) / 1150));
  }

  function updateClip(force = false) {
    if (!clip.current) return;
    const { width, height, pixels, progress, complete } = model;
    const step = Math.floor(progress * 55);
    if (!force && step === run.current.maskProgress) return;
    run.current.maskProgress = step;
    if (complete) {
      clip.current.setAttribute("d", "M0 0Z");
      return;
    }
    if (progress === 0) {
      clip.current.setAttribute("d", "M0 0H1V1H0Z");
      return;
    }

    let path = "";
    for (let y = 0; y < height; y += 1) {
      let first = -1;
      for (let x = 0; x <= width; x += 1) {
        const intact = x < width && pixels[(y * width + x) * 4] < 210;
        if (intact && first === -1) first = x;
        if (!intact && first !== -1) {
          path += "M" + (first / width).toFixed(4) + " " + (y / height).toFixed(4)
            + "H" + (x / width).toFixed(4) + "V" + ((y + 1) / height + 0.0005).toFixed(4)
            + "H" + (first / width).toFixed(4) + "Z";
          first = -1;
        }
      }
    }
    clip.current.setAttribute("d", path || "M0 0Z");
  }

  function inStage(target: BurnPoint) {
    const size = dimensions.current;
    return { x: size.x + target.x * size.width, y: size.y + target.y * size.height };
  }

  function placeTorch(scene: HTMLDivElement, target: BurnPoint) {
    const position = inStage(target);
    scene.style.setProperty("--torch-x", position.x + "px");
    scene.style.setProperty("--torch-y", position.y + "px");
    const flameHeight = dimensions.current.lighterWidth * 58 / 68;
    scene.style.setProperty("--flame-clearance", String(Math.max(0.14, (position.y - 6) / flameHeight)));
  }

  function draw(now: number, forceMask = false) {
    const strength = intensity(now);
    if (!reduced.current) {
      renderer.current?.draw(model, now * 0.001);
      torch.current?.draw(now * 0.001, strength, inStage(point.current ?? restingPoint), dimensions.current.lighterWidth);
      if (ashCanvas.current) ash.draw(ashCanvas.current);
      stage.current?.style.setProperty("--turbo", strength.toFixed(3));
    }
    if (!reduced.current || forceMask || model.complete) updateClip(forceMask);
  }

  function measure() {
    const sheet = paper.current;
    const scene = stage.current;
    if (!sheet || !scene) return;
    const size = dimensions.current = {
      x: sheet.offsetLeft, y: sheet.offsetTop,
      width: Math.max(1, sheet.clientWidth), height: Math.max(1, sheet.clientHeight),
      stageWidth: Math.max(1, scene.clientWidth), stageHeight: Math.max(1, scene.clientHeight),
      lighterWidth: lighter.current?.clientWidth || 76,
    };
    const park = inStage(restingPoint);
    scene.style.setProperty("--park-x", park.x + "px");
    scene.style.setProperty("--park-y", park.y + "px");
    if (scene.dataset.tracking === "true" && point.current) placeTorch(scene, point.current);
    renderer.current?.resize(size.width, size.height);
    torch.current?.resize(size.stageWidth, size.stageHeight);
    const dust = ashCanvas.current;
    if (dust) {
      const width = Math.max(1, Math.round(size.stageWidth / 1.75));
      const height = Math.max(1, Math.round(size.stageHeight / 1.75));
      if (dust.width !== width) dust.width = width;
      if (dust.height !== height) dust.height = height;
    }
    draw(performance.now(), true);
  }

  function schedule() {
    if (run.current.frame || document.hidden || (!activation.current && !model.active && !ash.active)) return;
    run.current.last = performance.now();
    run.current.frame = requestAnimationFrame(tick);
  }

  function tick(now: number) {
    const loop = run.current;
    loop.frame = 0;
    if (document.hidden) return;
    const elapsed = Math.max(0.001, (now - loop.last) / 1000);
    if (elapsed < 1 / 68) {
      loop.frame = requestAnimationFrame(tick);
      return;
    }
    loop.last = now;
    const delta = Math.min(maximumFrame, elapsed);
    const power = intensity(now);
    if (power > 0 && point.current) model.ignite(point.current);
    model.step(delta, power);

    if (!reduced.current) {
      const ember = model.sampleEmber();
      const source = ember && inStage(ember);
      const size = dimensions.current;
      ash.step(delta, source ? {
        x: source.x / size.stageWidth,
        y: source.y / size.stageHeight,
      } : undefined, power);
      if (renderer.current && loop.scale > 0.68) {
        loop.frameCount += 1;
        loop.frameTime += elapsed;
        if (loop.frameCount === 24) {
          if (loop.frameTime / loop.frameCount > 0.026) {
            loop.scale *= 0.8;
            renderer.current.setScale(loop.scale);
          }
          loop.frameCount = 0;
          loop.frameTime = 0;
        }
      }
    }

    if (model.complete && !completeReported.current) {
      completeReported.current = true;
      if (stage.current) stage.current.dataset.tracking = "false";
      setSpent(true);
      if (!activation.current) setStatus("spent");
    }
    audio.current?.update(power, model.active ? 0.52 + model.progress * (model.complete ? -0.2 : 0.23) : 0);
    draw(now);

    if (activation.current || model.active || ash.active) loop.frame = requestAnimationFrame(tick);
    else audio.current?.silence();
  }

  function stop() {
    if (!activation.current) return;
    activation.current = null;
    pointerId.current = null;
    if (stage.current) stage.current.dataset.drawing = "false";
    window.clearTimeout(pulse.current);
    setLit(false);
    setStatus(model.complete ? "spent" : "smolder");
    audio.current?.release();
    draw(performance.now());
    schedule();
  }

  function start(kind: Activation) {
    if (activation.current || model.complete) return false;
    activation.current = kind;
    if (stage.current) stage.current.dataset.drawing = String(kind === "stage");
    if (kind !== "stage") {
      point.current = restingPoint;
      if (stage.current) stage.current.dataset.tracking = "false";
    }
    if (point.current) model.ignite(point.current);
    startTime.current = performance.now();
    setLit(true);
    setStatus("lit");
    audio.current ??= createFireAudio();
    audio.current?.strike();
    ensureGraphics.current();
    schedule();
    return true;
  }

  useEffect(() => {
    let alive = true;
    let loading = false;
    const scene = stage.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const load = () => {
      if (loading || reduced.current) return;
      loading = true;
      void import("./terms-fire-shader.ts").then(({ createFireRenderer, createTorchRenderer }) => {
        if (!alive || !canvas.current || !torchCanvas.current || !print.current) return;
        renderer.current = createFireRenderer(canvas.current, print.current);
        torch.current = createTorchRenderer(torchCanvas.current);
        measure();
      }).catch(() => {
        // The original print and SVG lighter remain visible if WebGL fails.
      });
    };
    ensureGraphics.current = load;
    const updateMotion = () => {
      reduced.current = preference.matches;
      if (preference.matches) {
        if (scene) scene.dataset.tracking = "false";
        ash.reset();
        if (ashCanvas.current) ash.draw(ashCanvas.current);
        draw(performance.now(), true);
      } else {
        load();
        measure();
      }
    };
    reduced.current = preference.matches;
    const pause = () => {
      stop();
      if (document.hidden) {
        cancelAnimationFrame(run.current.frame);
        run.current.frame = 0;
        audio.current?.silence();
      }
    };
    const visibility = () => {
      if (document.hidden) pause();
      else if (model.active || ash.active) {
        audio.current?.wake();
        schedule();
      }
    };
    const resize = new ResizeObserver(measure);
    const intersection = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) load();
    }, { rootMargin: "100px" });
    if (scene) {
      resize.observe(scene);
      intersection.observe(scene);
    }
    if (paper.current) resize.observe(paper.current);
    measure();
    preference.addEventListener("change", updateMotion);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive = false;
      activation.current = null;
      ensureGraphics.current = () => {};
      cancelAnimationFrame(run.current.frame);
      run.current.frame = 0;
      window.clearTimeout(pulse.current);
      renderer.current?.dispose();
      torch.current?.dispose();
      audio.current?.dispose();
      renderer.current = undefined;
      torch.current = undefined;
      audio.current = undefined;
      resize.disconnect();
      intersection.disconnect();
      preference.removeEventListener("change", updateMotion);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    renderer.current?.refreshPrint();
    draw(performance.now(), true);
  }, [documentTitle, sections]);

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || model.complete || (activation.current && activation.current !== "stage")) return;
    const sheet = paper.current?.getBoundingClientRect();
    if (!sheet?.width || !sheet.height) return;
    const x = (event.clientX - sheet.left) / sheet.width;
    const y = (event.clientY - sheet.top) / sheet.height;
    const inside = x >= 0 && y >= 0 && x <= 1 && y <= 1;
    point.current = inside ? { x, y } : null;
    event.currentTarget.dataset.tracking = String(inside && !reduced.current);
    if (point.current && !reduced.current) placeTorch(event.currentTarget, point.current);
  }

  function hold(event: PointerEvent<HTMLElement>, kind: "stage" | "button") {
    if (event.button !== 0 || !event.isPrimary || !start(kind)) return false;
    if (kind === "stage") event.preventDefault();
    pointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    return true;
  }

  function release(event: PointerEvent<HTMLElement>) {
    if (pointerId.current === event.pointerId) stop();
  }

  function reset() {
    stop();
    cancelAnimationFrame(run.current.frame);
    run.current.frame = 0;
    model.reset();
    ash.reset();
    completeReported.current = false;
    setSpent(false);
    setStatus("fresh");
    draw(performance.now(), true);
    audio.current?.silence();
  }

  const resetAvailable = spent && !lit;
  const label = resetAvailable ? text.reset : text.ignite;
  return (
    <section className="terms-fire" aria-label={text.demo}>
      <div
        className="terms-fire__stage"
        ref={stage}
        data-lit={lit}
        data-spent={spent}
        onPointerMove={follow}
        onPointerLeave={() => {
          if (stage.current) stage.current.dataset.tracking = "false";
          if (activation.current === "stage") point.current = null;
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
        <svg width="0" height="0" className="terms-fire__clip" aria-hidden="true">
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path ref={clip} d="M0 0H1V1H0Z" />
            </clipPath>
          </defs>
        </svg>
        <div className="terms-fire__paper" ref={paper} aria-hidden="true">
          <div className="terms-fire__face" style={{ clipPath: "url(#" + clipId + ")" }}>
            <div className="terms-fire__print" ref={print}>
              <span>Skills Toolkit</span>
              <strong>{documentTitle}</strong>
              {sections.map((section) => <p key={section.title}>{section.text}</p>)}
            </div>
          </div>
          <canvas className="terms-fire__shader" ref={canvas} />
        </div>
        <canvas className="terms-fire__ash" ref={ashCanvas} aria-hidden="true" />
        <canvas className="terms-fire__torch-shader" ref={torchCanvas} aria-hidden="true" />
        <div
          className="terms-fire__torch"
          ref={lighter}
          aria-hidden="true"
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse") hold(event, "button");
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(event) => { if (activation.current === "button") event.preventDefault(); }}
        >
          <Lighter />
          <span className="terms-fire__grab" />
        </div>
        <div className="terms-fire__controls">
          <button
            type="button"
            className={`button terms-fire__ignite${resetAvailable ? "" : " button--primary"}`}
            data-lit={lit}
            data-reset={resetAvailable}
            aria-label={label}
            title={label}
            onPointerDown={(event) => {
              event.stopPropagation();
              buttonHeld.current = hold(event, "button");
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(event) => event.preventDefault()}
            onBlur={() => { if (activation.current === "keyboard") stop(); }}
            onKeyDown={(event) => {
              if (event.key === "Escape") stop();
              if (event.key !== " " || resetAvailable) return;
              event.preventDefault();
              if (!event.repeat) start("keyboard");
            }}
            onKeyUp={(event) => {
              if (event.key !== " " || activation.current !== "keyboard") return;
              event.preventDefault();
              stop();
            }}
            onClick={(event) => {
              if (event.detail > 0 && buttonHeld.current) {
                buttonHeld.current = false;
                return;
              }
              if (model.complete) reset();
              else if (event.detail === 0 && start("pulse")) pulse.current = window.setTimeout(stop, 450);
            }}
          >
            <Flame size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <span className="terms-fire__sr-status" role="status">{status && text[status]}</span>
    </section>
  );
}
