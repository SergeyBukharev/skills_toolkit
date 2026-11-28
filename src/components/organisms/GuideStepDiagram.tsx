import { useEffect, useRef, useState } from "react";

export type GuideDiagramKind = "export" | "folder" | "prompt";

export function GuideStepDiagram({ kind }: { kind: GuideDiagramKind }) {
  const diagramRef = useRef<SVGSVGElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const diagram = diagramRef.current;
    if (!diagram || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(diagram);
    return () => observer.disconnect();
  }, []);

  return (
    <svg
      ref={diagramRef}
      className="guide-diagram"
      data-entered={entered}
      viewBox="0 0 260 134"
      aria-hidden="true"
      focusable="false"
    >
      {diagrams[kind]}
    </svg>
  );
}

const diagrams = {
  export: (
    <>
      <path
        className="guide-diagram__route"
        d="M130 70h28a10 10 0 0 1 10 10v12h12"
      />
      <path
        className="guide-diagram__route guide-diagram__signal"
        d="m174 86 6 6-6 6"
      />
      <g>
        <rect
          className="guide-diagram__panel"
          x="28"
          y="22"
          width="102"
          height="86"
          rx="8"
        />
        <path
          className="guide-diagram__line"
          d="M28 45h102m-88-11h15m-15 24h33m-33 34h48"
        />
        <g className="guide-diagram__signal">
          <rect
            className="guide-diagram__highlight"
            x="41"
            y="64"
            width="76"
            height="17"
            rx="4"
          />
          <path
            className="guide-diagram__accent"
            d="M47 72.5h34m21-2 3 3 3-3"
          />
        </g>
      </g>
      <g className="guide-diagram__arrival">
        <path
          className="guide-diagram__panel"
          d="M192 50h24l16 16v41a5 5 0 0 1-5 5h-35a5 5 0 0 1-5-5V55a5 5 0 0 1 5-5Z"
        />
        <path className="guide-diagram__line" d="M216 50v16h16" />
        <text
          className="guide-diagram__label"
          x="209.5"
          y="92"
          textAnchor="middle"
        >
          .zip
        </text>
      </g>
    </>
  ),
  folder: (
    <>
      <path
        className="guide-diagram__panel"
        d="M36 42a7 7 0 0 1 7-7h41l11 10h121a7 7 0 0 1 7 7v54a7 7 0 0 1-7 7H43a7 7 0 0 1-7-7Z"
      />
      <path
        className="guide-diagram__line"
        d="M36 60h187m-170 9v24h15m-15-14h15m12 0h28m-28 14h34"
      />
      <path
        className="guide-diagram__route guide-diagram__signal"
        d="M173 34v7a7 7 0 0 1-7 7h-28a7 7 0 0 0-7 7v16m-5-5 5 5 5-5"
      />
      <path className="guide-diagram__panel" d="M157 22h24l7 7v5h-31Z" />
      <path className="guide-diagram__line" d="M181 22v7h7" />
      <g className="guide-diagram__arrival">
        <rect
          className="guide-diagram__highlight"
          x="128"
          y="77"
          width="80"
          height="23"
          rx="5"
        />
        <text
          className="guide-diagram__label"
          x="168"
          y="92.5"
          textAnchor="middle"
        >
          SKILL.md
        </text>
      </g>
    </>
  ),
  prompt: (
    <>
      <rect
        className="guide-diagram__panel"
        x="28"
        y="23"
        width="204"
        height="88"
        rx="8"
      />
      <path className="guide-diagram__line" d="M28 43h204m-190-10h16" />
      <rect
        className="guide-diagram__context"
        x="42"
        y="75"
        width="177"
        height="24"
        rx="5"
      />
      <path className="guide-diagram__line" d="M61 87h35m14 0h54" />
      <path
        className="guide-diagram__route guide-diagram__signal"
        d="M43 58h-5v26a3 3 0 0 0 3 3h11m-3-3 3 3-3 3"
      />
      <g className="guide-diagram__arrival">
        <rect
          className="guide-diagram__highlight"
          x="47"
          y="50"
          width="70"
          height="17"
          rx="4"
        />
        <text
          className="guide-diagram__label"
          x="82"
          y="62"
          textAnchor="middle"
        >
          $ /
        </text>
        <circle className="guide-diagram__highlight" cx="205" cy="87" r="8" />
        <path className="guide-diagram__accent" d="M205 91v-8m-3 3 3-3 3 3" />
      </g>
    </>
  ),
};
