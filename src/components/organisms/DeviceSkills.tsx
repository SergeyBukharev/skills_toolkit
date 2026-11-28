import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Skeleton } from "../molecules/Feedback.tsx";
import { InventoryImport, type ImportedInventory } from "../molecules/InventoryImport.tsx";
import { Segmented } from "../molecules/Segmented.tsx";
import { parseInventory, type Inventory } from "../../lib/inventory-import.ts";
import type { Language } from "../../lib/preferences.ts";

type InventorySource = "device" | "import";
const pageSize = 30;

export function DeviceSkills({ language = "ru", localFeatures }: { language?: Language; localFeatures: boolean }) {
  const en = language === "en";
  const [deviceInventory, setDeviceInventory] = useState<Inventory | null>(null);
  const [imported, setImported] = useState<ImportedInventory | null>(null);
  const [source, setSource] = useState<InventorySource>("device");
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [showCopies, setShowCopies] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  useEffect(() => {
    if (!localFeatures) return;
    const controller = new AbortController();
    fetch("/api/installed-skills", {
      signal: controller.signal,
      mode: "same-origin",
    })
      .then(async (response) => {
        if (response.ok) {
          const inventory = parseInventory(await response.json());
          if (!controller.signal.aborted) setDeviceInventory(inventory);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoaded(true);
      });
    return () => controller.abort();
  }, [localFeatures]);

  function selectSource(next: InventorySource) {
    setSource(next);
    setQuery("");
    setShowCopies(false);
    setVisible(pageSize);
  }

  const inventory = source === "import" ? imported?.inventory : localFeatures ? deviceInventory : null;
  const search = query.trim().toLocaleLowerCase(language);
  const installedCount =
    inventory?.skills.filter((skill) => skill.kind !== "other").length ?? 0;
  const otherCount = (inventory?.skills.length ?? 0) - installedCount;
  const matches =
    inventory?.skills
      .filter(({ name, path, scope }) =>
        `${name} ${scope} ${path}`.toLocaleLowerCase(language).includes(search),
      )
      .filter((skill) => showCopies || skill.kind !== "other") ?? [];
  const scannedAt = inventory && new Date(inventory.scannedAt);

  return (
    <details className="device-skills">
      <summary>
        {en ? "Skills on this device" : "Скиллы на устройстве"} {inventory && <span>{installedCount}</span>}
      </summary>
      <div className="device-skills__body">
        <InventoryImport
          selected={imported}
          language={language}
          onImport={(selection) => {
            setImported(selection);
            selectSource("import");
          }}
          onRemove={() => {
            setImported(null);
            selectSource("device");
          }}
        />
        {localFeatures && !loaded && !inventory ? (
          <div role="status" aria-label={en ? "Loading local skills" : "Загрузка локальных скиллов"}>
            <Skeleton className="page-skeleton__line" />
          </div>
        ) : inventory ? (
          <div className="device-skills__inventory">
            {localFeatures && deviceInventory && imported && (
              <Segmented<InventorySource>
                label={en ? "Skill list source" : "Источник списка скиллов"}
                value={source}
                onChange={selectSource}
                options={[
                  { value: "device", label: en ? "Device scan" : "Скан устройства" },
                  { value: "import", label: en ? "Imported list" : "Список из файла" },
                ]}
              />
            )}
            {scannedAt && (
              <p className="device-skills__metadata">
                {source === "import"
                  ? (en ? "Snapshot from" : "Снимок от")
                  : (en ? "Agent folders · scanned" : "В каталогах агентов · список от")} {scannedAt.toLocaleDateString(language)}
              </p>
            )}
            {inventory.skills.length > 0 && <Field label={en ? "Search the skill list" : "Поиск по списку скиллов"}>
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
            </Field>}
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
              <p role="status">
                {inventory.skills.length === 0
                  ? (en ? "This list is empty." : "В этом списке нет скиллов.")
                  : (en ? "No skills found." : "Ничего не найдено.")}
              </p>
            )}
            {matches.length > visible && (
              <Button
                type="button"
                onClick={() => setVisible(visible + pageSize)}
              >
                {en ? "Show more" : "Показать ещё"} ({matches.length - visible})
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </details>
  );
}
