import { useId } from "react";

const depths = [1, 3, 6] as const;
type Depth = (typeof depths)[number];
const copy = {
  ru: {
    legend: "Глубина исследования",
    hint: "Лимит включает исходную страницу.",
    units: { 1: "страница", 3: "страницы", 6: "страниц" },
  },
  en: {
    legend: "Research depth",
    hint: "The limit includes the starting page.",
    units: { 1: "page", 3: "pages", 6: "pages" },
  },
};

export function DepthSelector({
  value,
  onChange,
  language = "ru",
}: {
  value: Depth;
  onChange: (value: Depth) => void;
  language?: "ru" | "en";
}) {
  const hint = useId();
  const t = copy[language];
  return (
    <fieldset className="depth-selector" aria-describedby={hint}>
      <legend>{t.legend}</legend>
      <p id={hint} className="field__hint">
        {t.hint}
      </p>
      <div className="depth-selector__track">
        {depths.map((depth) => (
          <label key={depth}>
            <input
              type="radio"
              name="research-depth"
              value={depth}
              checked={value === depth}
              onChange={() => onChange(depth)}
            />
            <span>{depth}&nbsp;{t.units[depth]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
