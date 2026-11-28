import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import "./CardCue.css";

type ActiveCue = { host: HTMLElement; dispose(): void };
let current: ActiveCue | undefined;

function loadRuntime() {
  return Promise.all([
    import("@rive-app/canvas-lite"),
    import("@rive-app/canvas-lite/rive.wasm?url"),
    import("@rive-app/canvas-lite/rive_fallback.wasm?url"),
    import("./card-cue.riv?url"),
  ]).then(([{ Rive, RuntimeLoader }, wasm, fallback, cue]) => {
    RuntimeLoader.setWasmUrl(wasm.default);
    RuntimeLoader.setWasmFallbackUrl(fallback.default);
    return { Rive, src: cue.default };
  });
}

let runtime: ReturnType<typeof loadRuntime> | undefined;

export function playCardCue(button: HTMLElement) {
  const candidate = button.querySelector<HTMLElement>(".card-cue");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!candidate?.getClientRects().length || motion.matches || document.hidden || current?.host === candidate) return;
  if (window.matchMedia("(forced-colors: active)").matches) return;
  const host = candidate;
  current?.dispose();

  const canvas = document.createElement("canvas");
  canvas.className = "card-cue__canvas";
  const resolution = Math.round(28 * Math.min(window.devicePixelRatio || 1, 2));
  canvas.width = resolution;
  canvas.height = resolution;
  let player: InstanceType<Awaited<ReturnType<typeof loadRuntime>>["Rive"]> | undefined;
  let observer: IntersectionObserver | undefined;
  let deadline = window.setTimeout(dispose, 2200);

  const cue = { host, dispose };
  current = cue;
  motion.addEventListener("change", dispose);
  document.addEventListener("visibilitychange", onVisibility);

  function onVisibility() {
    if (document.hidden) dispose();
  }

  function dispose() {
    if (current !== cue) return;
    current = undefined;
    window.clearTimeout(deadline);
    observer?.disconnect();
    player?.cleanup();
    canvas.remove();
    host.removeAttribute("data-playing");
    motion.removeEventListener("change", dispose);
    document.removeEventListener("visibilitychange", onVisibility);
  }

  runtime ??= loadRuntime().catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  void runtime.then(({ Rive, src }) => {
    if (current !== cue) return;
    if (!host.isConnected || motion.matches || document.hidden) {
      dispose();
      return;
    }
    host.append(canvas);
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) dispose();
      });
      observer.observe(host);
    }
    player = new Rive({
      src,
      canvas,
      autoplay: true,
      stateMachine: "Cue",
      shouldDisableRiveListeners: true,
      onLoad: () => {
        if (current !== cue) return;
        host.setAttribute("data-playing", "");
        window.clearTimeout(deadline);
        deadline = window.setTimeout(dispose, 540);
      },
      onLoadError: dispose,
    });
  }).catch(dispose);
}

export function CardCue({ className = "", size = 16, fallback }: {
  className?: string;
  size?: number;
  fallback?: ReactNode;
}) {
  return (
    <span className={`card-cue ${className}`} style={{ inlineSize: size, blockSize: size }} aria-hidden="true">
      <span className="card-cue__fallback">{fallback ?? <ChevronRight size={size} />}</span>
    </span>
  );
}
