import { FolderOpen, Trash2, FileText } from "lucide-react";
import type { SkillPackage } from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { Badge } from "../atoms/Badge.tsx";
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
          <span className="eyebrow">ЛОКАЛЬНАЯ КОЛЛЕКЦИЯ</span>
          <h1>Ваша библиотека.</h1>
          <p className="muted">
            Скиллы хранятся только в этом браузере. Экспортируйте важные пакеты.
          </p>
        </div>
        <Button variant="primary" onClick={onCreate}>
          Создать скилл
        </Button>
      </div>
      {!items.length ? (
        <div className="empty-state">
          <FolderOpen size={40} strokeWidth={1} />
          <h2>Здесь появятся ваши инструменты.</h2>
          <p>Создайте скилл и нажмите «Сохранить» в редакторе.</p>
          <Button onClick={onCreate}>Начать с источника</Button>
        </div>
      ) : (
        <div className="library-list">
          {items.map((pkg) => (
            <article key={pkg.id} className="library-item">
              <div className="library-item__icon">
                <FileText size={24} />
              </div>
              <div className="library-item__text">
                <h2>{pkg.title}</h2>
                <p>{pkg.url}</p>
                <small>
                  {new Date(pkg.createdAt).toLocaleDateString("ru")} ·{" "}
                  {Object.keys(pkg.files).length} файлов
                </small>
              </div>
              <Badge>{pkg.target}</Badge>
              <Button onClick={() => onOpen(pkg)}>Открыть</Button>
              <button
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
    </section>
  );
}
