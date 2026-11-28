import type { WaveEvent, WaveRequest } from "./crt-wave.worker.ts";

type Pass = { cover: HTMLElement; startsAt: number; duration: number; id: number };
type Runtime = { worker: Worker; canvas: HTMLCanvasElement; ready: boolean };

let runtime: Runtime | null | undefined;
let pass: Pass | undefined;
let serial = 0;
let removeTimer = 0;

function stop() {
  pass = undefined;
  window.clearTimeout(removeTimer);
  runtime?.canvas.remove();
  runtime?.worker.postMessage({ kind: "stop" } satisfies WaveRequest);
}

function present(active: Runtime, next: Pass) {
  const remaining = next.startsAt + next.duration - (performance.timeOrigin + performance.now());
  const width = next.cover.clientWidth;
  const height = next.cover.clientHeight;
  if (remaining <= 0 || !next.cover.isConnected || !width || !height || document.hidden) {
    stop();
    return;
  }

  const scale = Math.min(1, 224 / width, 120 / height);
  const { canvas, worker } = active;
  canvas.style.opacity = "0";
  next.cover.append(canvas);
  worker.postMessage({
    kind: "play", id: next.id, startsAt: next.startsAt, duration: next.duration,
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  } satisfies WaveRequest);
  window.clearTimeout(removeTimer);
  removeTimer = window.setTimeout(() => {
    if (pass?.id === next.id) stop();
  }, remaining);
}

function createRuntime(): Runtime | null {
  const canvas = document.createElement("canvas");
  if (typeof Worker === "undefined" || typeof canvas.transferControlToOffscreen !== "function") return null;
  canvas.className = "catalog-art__wave";
  const worker = new Worker(new URL("./crt-wave.worker.ts", import.meta.url), { type: "module" });
  const active: Runtime = { worker, canvas, ready: false };
  const unavailable = () => {
    pass = undefined;
    window.clearTimeout(removeTimer);
    canvas.remove();
    worker.terminate();
    runtime = null;
  };
  worker.addEventListener("error", unavailable);
  worker.addEventListener("message", ({ data }: MessageEvent<WaveEvent>) => {
    if (data.kind === "unavailable") unavailable();
    else if (data.kind === "ready") {
      active.ready = true;
      if (pass) present(active, pass);
    } else if (data.id === pass?.id && canvas.isConnected) {
      canvas.style.opacity = "";
    }
  });
  const surface = canvas.transferControlToOffscreen();
  worker.postMessage({ kind: "init", canvas: surface } satisfies WaveRequest, [surface]);
  return active;
}

export function playCrtWave(cover: HTMLElement, start: number, duration: number) {
  if (!cover.isConnected || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (performance.now() - start >= duration) return;
  if (runtime === undefined) runtime = createRuntime();
  if (!runtime) return;
  pass = { cover, startsAt: performance.timeOrigin + start, duration, id: ++serial };
  if (runtime.ready) present(runtime, pass);
}
