import { useEffect, useId, useRef, useState } from "react";
import "./CatalogArt.css";

const accent = "#ec6029";
const graphite = "#2f312e";
const body = "#e7e7e1";
const seam = "#c2c3bb";

function Illustration({ kind, position }: { kind: number; position: number }) {
  switch (kind) {
    case 0:
      return (
        <g>
          <rect
            x="43"
            y="39"
            width="134"
            height="84"
            rx="12"
            fill={body}
            stroke={seam}
          />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={58 + i * 38}
                y="54"
                width="28"
                height="53"
                rx="5"
                fill="#d2d3cc"
              />
              <rect
                x={62 + i * 38}
                y={58 + ((i * 11 + position * 3) % 27)}
                width="20"
                height="16"
                rx="3"
                fill={i === position ? accent : graphite}
              />
            </g>
          ))}
        </g>
      );
    case 1:
      return (
        <g>
          <rect
            x="45"
            y="45"
            width="130"
            height="72"
            rx="12"
            fill={body}
            stroke={seam}
          />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={62 + i * 36}
                y="56"
                width="25"
                height="49"
                rx="13"
                fill={graphite}
              />
              <circle
                cx={74.5 + i * 36}
                cy={i === position ? 68 : 93}
                r="9"
                fill={i === position ? accent : "#f9f9f5"}
              />
            </g>
          ))}
        </g>
      );
    case 2:
      return (
        <g>
          <path d="M59 97 110 78l51 19v12l-51 20-51-20z" fill={graphite} />
          <path d="M59 77 110 58l51 19v12l-51 20-51-20z" fill="#a7a9a0" />
          <path
            d="M59 57 110 38l51 19v13l-51 19-51-19z"
            fill={body}
            stroke={seam}
          />
          <ellipse
            cx={96 + position * 14}
            cy="60"
            rx="8"
            ry="4"
            fill={accent}
          />
        </g>
      );
    case 3:
      return (
        <g>
          <rect
            x="50"
            y="37"
            width="120"
            height="91"
            rx="12"
            fill={body}
            stroke={seam}
          />
          <circle cx="110" cy="82" r="33" fill="#f6f6f1" stroke="#b4b5ac" />
          <circle cx="110" cy="82" r="25" fill={graphite} />
          <path
            d="M110 80v-16"
            stroke={accent}
            strokeWidth="4"
            strokeLinecap="round"
            transform={`rotate(${-45 + position * 45} 110 82)`}
          />
          <path d="M67 113h13m60 0h13" stroke="#8f9186" />
        </g>
      );
    case 4:
      return (
        <g>
          <rect
            x="58"
            y="44"
            width="104"
            height="74"
            rx="37"
            fill={body}
            stroke={seam}
          />
          <circle cx="103" cy="79" r="27" fill={graphite} />
          <circle
            cx="103"
            cy="79"
            r="18"
            fill="#b9bbb0"
            stroke="#151814"
            strokeWidth="3"
          />
          <circle cx="103" cy="79" r="9" fill="#eaebe5" />
          <path
            d="m121 98 23 24"
            stroke={graphite}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <circle cx="142" cy={62 + position * 10} r="5" fill={accent} />
        </g>
      );
    case 5:
      return (
        <g>
          <rect
            x="47"
            y="42"
            width="126"
            height="78"
            rx="10"
            fill={body}
            stroke={seam}
          />
          <rect x="59" y="54" width="78" height="54" rx="5" fill={graphite} />
          <path
            d="M66 82h16l7-13 8 24 9-16h22"
            fill="none"
            stroke="#e9ebe0"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx="154"
              cy={64 + i * 16}
              r="4"
              fill={i === position ? accent : "#919389"}
            />
          ))}
        </g>
      );
    case 6:
      return (
        <g>
          <rect
            x="50"
            y="40"
            width="120"
            height="83"
            rx="10"
            fill={body}
            stroke={seam}
          />
          <path d="M62 106h96" stroke={seam} />
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={75 + i * 27}
              y={87 - i * 12}
              width="18"
              height={19 + i * 12}
              rx="3"
              fill={i === position ? accent : graphite}
            />
          ))}
        </g>
      );
    case 7:
      return (
        <g>
          <rect
            x="48"
            y="38"
            width="124"
            height="86"
            rx="12"
            fill={body}
            stroke={seam}
          />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x="60"
                y={51 + i * 21}
                width="100"
                height="15"
                rx="4"
                fill="#f8f8f3"
              />
              <rect
                x="65"
                y={55 + i * 21}
                width={i === position ? 69 : 48}
                height="7"
                rx="2"
                fill={i === position ? accent : graphite}
              />
            </g>
          ))}
        </g>
      );
    default:
      return (
        <g>
          <rect x="64" y="37" width="92" height="91" rx="12" fill={graphite} />
          <rect x="72" y="45" width="76" height="75" rx="7" fill={body} />
          <path
            d="M88 64h43M88 77h43M88 90h25"
            stroke={graphite}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="131" cy="101" r="6" fill={accent} />
        </g>
      );
  }
}

export function CatalogArt({
  kind,
  seed,
  interactive = true,
}: {
  kind: number;
  seed: string;
  interactive?: boolean;
}) {
  const [active, setActive] = useState(false);
  const frame = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shadow = useId();
  const pattern = [...seed].reduce(
    (value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );
  const position = pattern % 3;

  useEffect(() => {
    const element = frame.current?.parentElement;
    if (!element || !interactive) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const show = (event: Event) => {
      if (!motion.matches && (!("pointerType" in event) || event.pointerType === "mouse"))
        setActive(true);
    };
    const hide = () => {
      if (!element.matches(":focus-visible, :hover")) setActive(false);
    };
    element.addEventListener("pointerenter", show);
    element.addEventListener("pointerleave", hide);
    element.addEventListener("focus", show);
    element.addEventListener("blur", hide);
    return () => {
      element.removeEventListener("pointerenter", show);
      element.removeEventListener("pointerleave", hide);
      element.removeEventListener("focus", show);
      element.removeEventListener("blur", hide);
    };
  }, [interactive]);

  useEffect(() => {
    if (
      !active ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const surface = canvas.current;
    let stop: (() => void) | undefined;
    let disposed = false;
    import("./catalog-shader.ts")
      .then(({ playCatalogShader }) => {
        if (!disposed && surface) stop = playCatalogShader(surface, position);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      stop?.();
    };
  }, [active, position]);

  return (
    <span ref={frame} className="catalog-art" data-kind={kind} aria-hidden="true">
      <svg viewBox="0 0 220 164" focusable="false">
        <defs>
          <radialGradient id={shadow}>
            <stop stopColor="#21241e" stopOpacity=".17" />
            <stop offset="1" stopColor="#21241e" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="catalog-art__assembly">
          <ellipse cx="110" cy="130" rx="72" ry="15" fill={`url(#${shadow})`} />
          <Illustration kind={kind} position={position} />
        </g>
        <g fill="currentColor" opacity=".29">
          {Array.from({ length: 6 }, (_, index) => (
            <rect
              key={index}
              x={18 + index * 5}
              y="133"
              width="2"
              height={3 + ((pattern >>> (index * 3)) & 7)}
              rx="1"
            />
          ))}
        </g>
      </svg>
      {active && <canvas ref={canvas} width={220} height={164} />}
    </span>
  );
}
