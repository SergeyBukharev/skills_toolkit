import { animate } from "motion/mini";
import type { FocusEvent, PointerEvent } from "react";
import { playCardCue } from "./CardCue.tsx";
import { coverArtwork } from "./cover-artwork.ts";
import "./CatalogArt.css";

const powerEasing: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function playCover(container: HTMLElement) {
  playCardCue(container);
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof Element.prototype.animate !== "function"
  ) return;

  const phosphor = container.querySelector<SVGSVGElement>(".catalog-art__phosphor");
  const sweep = container.querySelector<HTMLElement>(".catalog-art__sweep");
  if (!phosphor || !sweep) return;

  animate(
    phosphor,
    {
      transform: ["scale(1)", "scale(0.9, 1.06)", "scale(1.09, 0.98)", "scale(1)"],
      opacity: [1, 0.68, 1, 1],
    },
    { duration: 0.4, ease: powerEasing },
  );
  animate(
    sweep,
    { transform: ["translateY(-105%)", "translateY(105%)"], opacity: [0, 0.45, 0] },
    { duration: 0.52, ease: "easeOut" },
  );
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
          <path className="catalog-art__mark" d={mark} />
          <path className="catalog-art__detail" d={detail} />
        </g>
      </svg>
    </span>
  );
}
