import { useEffect, useState, type ChangeEvent } from "react";
import { Search } from "lucide-react";
import { isStaticSite } from "../../lib/generate.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Notice, Skeleton } from "../molecules/Feedback.tsx";
import type { Language } from "../../lib/preferences.ts";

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

export function DeviceSkills({ language = "ru" }: { language?: Language }) {
  const en = language === "en";
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [loading, setLoading] = useState(!isStaticSite);
  const [query, setQuery] = useState("");
  const [showCopies, setShowCopies] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  const [error, setError] = useState(false);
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
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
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
      setError(false);
    } catch {
      setError(true);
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
        {en ? "Skills on this device" : "Скиллы на устройстве"} {inventory && <span>{installedCount}</span>}
      </summary>
      <div className="device-skills__body">
        {scannedAt && !Number.isNaN(scannedAt.valueOf()) && (
          <p className="muted">
            {en ? "Agent folders · scanned" : "В каталогах агентов · список от"} {scannedAt.toLocaleDateString(language)}
          </p>
        )}
        {loading ? (
          <div role="status" aria-label={en ? "Loading local skills" : "Загрузка локальных скиллов"}>
            <Skeleton className="page-skeleton__line" />
          </div>
        ) : inventory ? (
          <>
            <Field label={en ? "Search installed skills" : "Поиск по установленным скиллам"}>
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
                {en ? "Include copies and other local files" : "Включить копии и другие локальные файлы"} ({otherCount})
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
              <p role="status">{en ? "No skills found." : "Ничего не найдено."}</p>
            )}
            {matches.length > visible && (
              <Button
                type="button"
                onClick={() => setVisible(visible + pageSize)}
              >
                {en ? "Show more" : "Показать ещё"} ({matches.length - visible})
              </Button>
            )}
          </>
        ) : (
          <>
            <p>
              {en ? "Choose a local inventory file. It is read on your device." : "Выберите локальный файл списка. Браузер прочитает его на устройстве."}
            </p>
            <Field label={en ? "Skill inventory file" : "Файл списка скиллов"}>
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
          <Notice tone="error" role="alert" onDismiss={() => setError(false)} dismissLabel={en ? "Dismiss error" : "Закрыть ошибку"}>
            {en ? "Could not read the list. Choose an installed-skills.json file under 5 MB." : "Не удалось прочитать список. Выберите файл installed-skills.json размером до 5 МБ."}
          </Notice>
        )}
      </div>
    </details>
  );
}
