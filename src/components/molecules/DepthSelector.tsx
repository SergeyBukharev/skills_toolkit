const depths = [1, 3, 6] as const;
type Depth = (typeof depths)[number];

export function DepthSelector({
  value,
  onChange,
}: {
  value: Depth;
  onChange: (value: Depth) => void;
}) {
  return (
    <fieldset className="depth-selector">
      <legend>
        Глубина исследования <span>до страниц</span>
      </legend>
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
            <span>{depth}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
