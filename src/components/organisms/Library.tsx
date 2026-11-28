import { Trash2, FileText, ChevronRight } from "lucide-react";
import type { SkillPackage } from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { DeviceSkills } from "./DeviceSkills.tsx";
import type { Language } from "../../lib/preferences.ts";
const platformName = {
  codex: "Codex",
  claude: "Claude",
  generic: "Универсальный",
};
export function Library({
  items,
  onOpen,
  onDelete,
  onCreate,
  language = "ru",
  localFeatures,
}: {
  items: SkillPackage[];
  onOpen: (p: SkillPackage) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
  language?: Language;
  localFeatures: boolean;
}) {
  const en = language === "en";
  return (
    <section className="library">
      <div className="section-title">
        <div>
          <h1>{en ? "Saved skills" : "Сохранённые скиллы"}</h1>
          <p className="muted">{en
            ? "Open a skill to edit or download it. This library is stored in this browser."
            : "Откройте скилл, чтобы изменить или скачать его. Библиотека хранится в этом браузере."}</p>
        </div>
        <Button variant="primary" onClick={onCreate}>
          {en ? "Create a skill" : "Создать скилл"}
        </Button>
      </div>
      {!items.length ? (
        <div className="empty-state">
          <h2>{en ? "No saved skills" : "Нет сохранённых скиллов"}</h2>
          <p>{en ? "To keep a skill here, choose Save in the editor." : "Чтобы добавить скилл сюда, нажмите «Сохранить» в редакторе."}</p>
        </div>
      ) : (
        <div className="library-list">
          {items.map((pkg) => (
            <article key={pkg.id} className="library-item">
              <button
                type="button"
                className="library-item__open"
                onClick={() => onOpen(pkg)}
                aria-label={`${en ? "Open" : "Открыть"} ${pkg.title}`}
              >
                <FileText size={21} aria-hidden="true" />
                <span className="library-item__text">
                  <strong>{pkg.title}</strong>
                  <small>
                    {en && pkg.target === "generic" ? "Universal" : platformName[pkg.target]}
                    {" · "}{pkg.sourceNote || pkg.url || (en ? "Pasted text" : "Вставленный текст")}
                  </small>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`${en ? "Delete" : "Удалить"} ${pkg.title}`}
                onClick={() => onDelete(pkg.id)}
              >
                <Trash2 size={17} />
              </button>
            </article>
          ))}
        </div>
      )}
      <DeviceSkills language={language} localFeatures={localFeatures} />
    </section>
  );
}
