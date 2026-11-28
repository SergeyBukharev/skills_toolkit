import { useId } from "react";

const depths = [
  { value: 1, label: "1\u00a0страница" },
  { value: 3, label: "3\u00a0страницы" },
  { value: 6, label: "6\u00a0страниц" },
] as const;
type Depth = (typeof depths)[number]["value"];

export function DepthSelector({
  value,
  onChange,
}: {
  value: Depth;
  onChange: (value: Depth) => void;
}) {
  const hint = useId();
  return (
    <fieldset className="depth-selector" aria-describedby={hint}>
      <legend>Глубина исследования</legend>
      <p id={hint} className="field__hint">
        Лимит включает исходную страницу.
      </p>
      <div className="depth-selector__track">
        {depths.map(({ value: depth, label }) => (
          <label key={depth}>
            <input
              type="radio"
              name="research-depth"
              value={depth}
              checked={value === depth}
              onChange={() => onChange(depth)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
