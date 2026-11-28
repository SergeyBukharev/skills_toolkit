import { useEffect, useState, type ChangeEvent } from "react";
import { Search } from "lucide-react";
import { isStaticSite } from "../../lib/generate.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";

type DeviceSkill = {
  name: string;
  path: string;
  scope: string;
  kind?: "installed" | "other";
};
type Inventory = { scannedAt: string; skills: DeviceSkill[] };
const pageSize = 30;

function parseInventory(value: unknown): Inventory {
  if (!value || typeof value !== "object")
    throw new Error("Неверный формат списка.");
  const { scannedAt, skills } = value as Partial<Inventory>;
  if (
    typeof scannedAt !== "string" ||
    !Array.isArray(skills) ||
    !skills.every(
      (skill) =>
        skill &&
        typeof skill.name === "string" &&
        typeof skill.path === "string" &&
        typeof skill.scope === "string",
    )
  )
    throw new Error("Выберите JSON со списком скиллов.");
  return { scannedAt, skills };
}

export function DeviceSkills() {
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [query, setQuery] = useState("");
  const [showCopies, setShowCopies] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  const [error, setError] = useState("");
  useEffect(() => {
    if (isStaticSite) return;
    const controller = new AbortController();
    fetch("/api/installed-skills", {
      signal: controller.signal,
      mode: "same-origin",
    })
      .then(async (response) => {
        if (response.ok) setInventory(parseInventory(await response.json()));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function importList(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 5_000_000)
        throw new Error("Выберите JSON размером до 5 МБ.");
      setInventory(parseInventory(JSON.parse(await file.text())));
      setQuery("");
      setShowCopies(false);
      setVisible(pageSize);
      setError("");
    } catch {
      setError(
        "Не удалось прочитать список. Выберите файл installed-skills.json размером до 5 МБ.",
      );
    }
  }

  const search = query.trim().toLocaleLowerCase("ru");
  const installedCount =
    inventory?.skills.filter((skill) => skill.kind !== "other").length ?? 0;
  const otherCount = (inventory?.skills.length ?? 0) - installedCount;
  const matches =
    inventory?.skills
      .filter(({ name, path, scope }) =>
        `${name} ${scope} ${path}`.toLocaleLowerCase("ru").includes(search),
      )
      .filter((skill) => showCopies || skill.kind !== "other") ?? [];
  const scannedAt = inventory && new Date(inventory.scannedAt);

  return (
    <details className="device-skills">
      <summary>
        Скиллы на устройстве {inventory && <span>{installedCount}</span>}
      </summary>
      <div className="device-skills__body">
        {scannedAt && !Number.isNaN(scannedAt.valueOf()) && (
          <p className="muted">
            В каталогах агентов · список от {scannedAt.toLocaleDateString("ru")}
          </p>
        )}
        {inventory ? (
          <>
            <Field label="Поиск по установленным скиллам">
              {(id) => (
                <div className="input-icon">
                  <Search size={16} aria-hidden="true" />
                  <input
                    id={id}
                    type="search"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setVisible(pageSize);
                    }}
                  />
                </div>
              )}
            </Field>
            {otherCount > 0 && (
              <label className="device-skills__copies">
                <input
                  type="checkbox"
                  checked={showCopies}
                  onChange={(event) => {
                    setShowCopies(event.target.checked);
                    setVisible(pageSize);
                  }}
                />
                Включить копии и другие локальные файлы ({otherCount})
              </label>
            )}
            {matches.length ? (
              <ul className="device-skills__list">
                {matches.slice(0, visible).map((skill) => (
                  <li key={skill.path}>
                    <strong>{skill.name}</strong>
                    <small>{skill.scope}</small>
                    <span>{skill.path}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">Ничего не найдено.</p>
            )}
            {matches.length > visible && (
              <Button
                type="button"
                onClick={() => setVisible(visible + pageSize)}
              >
                Показать ещё ({matches.length - visible})
              </Button>
            )}
          </>
        ) : (
          <>
            <p>
              Выберите локальный файл списка. Браузер прочитает его на
              устройстве.
            </p>
            <Field label="Файл списка скиллов">
              {(id) => (
                <input
                  id={id}
                  type="file"
                  accept=".json,application/json"
                  onChange={importList}
                />
              )}
            </Field>
          </>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
