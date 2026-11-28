import { animate } from "motion/mini";
import type { FocusEvent, PointerEvent } from "react";
import { playCardCue } from "./CardCue.tsx";
import { coverArtwork } from "./cover-artwork.ts";
import "./CatalogArt.css";

const passes = new WeakMap<HTMLElement, number>();

export function playCover(container: HTMLElement, mode: "card" | "preview" = "card") {
  playCardCue(container);
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof Element.prototype.animate !== "function"
  ) return;

  const cover = container.querySelector<HTMLElement>(".catalog-art");
  const sweep = cover?.querySelector<HTMLElement>(".catalog-art__sweep");
  const start = performance.now();
  if (!cover || !sweep || start < (passes.get(cover) ?? 0)) return;
  const duration = mode === "preview" ? 1.24 : 1.08;
  passes.set(cover, start + duration * 1000);
  animate(
    sweep,
    { transform: ["translateY(-66%)", "translateY(-37%)", "translateY(34%)", "translateY(66%)"], opacity: [0, 0.69, 0.56, 0] },
    { duration, ease: "linear", times: [0, 0.22, 0.76, 1] },
  );
  void import("./crt-wave.ts").then(({ playCrtWave }) => playCrtWave(cover, start, duration * 1000)).catch(() => {});
}

export function playCoverOnPointer(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== "touch") playCover(event.currentTarget);
}

export function playCoverOnTouch(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType === "touch") playCover(event.currentTarget);
}

export function playCoverOnFocus(event: FocusEvent<HTMLButtonElement>) {
  if (event.currentTarget.matches(":focus-visible")) playCover(event.currentTarget);
}

export function CatalogArt({
  title,
  kind,
  slug,
  compact = false,
  large = false,
}: {
  title: string;
  kind: number;
  slug?: string;
  compact?: boolean;
  large?: boolean;
}) {
  const { mark, detail, angle } = coverArtwork(title, kind, slug);
  const size = compact ? " catalog-art--compact" : large ? " catalog-art--large" : "";
  return (
    <span className={`catalog-art${size}`} aria-hidden="true">
      <span className="catalog-art__sweep" />
      <svg
        className="catalog-art__phosphor"
        viewBox="0 0 64 56"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        <g transform={`rotate(${angle} 32 28)`}>
          <g className="catalog-art__echo"><path d={mark} /><path d={detail} /></g>
          <path className="catalog-art__mark" d={mark} pathLength="1" />
          <path className="catalog-art__detail" d={detail} pathLength="1" />
        </g>
      </svg>
    </span>
  );
}
