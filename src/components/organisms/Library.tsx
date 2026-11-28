import { Trash2, FileText, ChevronRight } from "lucide-react";
import type { SkillPackage } from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { DeviceSkills } from "./DeviceSkills.tsx";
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
}: {
  items: SkillPackage[];
  onOpen: (p: SkillPackage) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <section className="library">
      <div className="section-title">
        <div>
          <h1>Библиотека</h1>
          <p className="muted">Скиллы хранятся в&nbsp;этом браузере.</p>
        </div>
        <Button variant="primary" onClick={onCreate}>
          Создать скилл
        </Button>
      </div>
      {!items.length ? (
        <div className="empty-state">
          <h2>Нет сохранённых пакетов</h2>
          <p>Создайте скилл и&nbsp;нажмите «Сохранить» в&nbsp;редакторе.</p>
        </div>
      ) : (
        <div className="library-list">
          {items.map((pkg) => (
            <article key={pkg.id} className="library-item">
              <button
                type="button"
                className="library-item__open"
                onClick={() => onOpen(pkg)}
                aria-label={`Открыть ${pkg.title}`}
              >
                <FileText size={21} aria-hidden="true" />
                <span className="library-item__text">
                  <strong>{pkg.title}</strong>
                  <small>
                    {platformName[pkg.target]} · {pkg.url}
                  </small>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Удалить ${pkg.title}`}
                onClick={() => onDelete(pkg.id)}
              >
                <Trash2 size={17} />
              </button>
            </article>
          ))}
        </div>
      )}
      <DeviceSkills />
    </section>
  );
}
