import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, LockKeyhole, Search, X } from "lucide-react";
import type {
  CatalogBranch,
  CatalogEntry,
  SkillPackage,
} from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { CardCue } from "../molecules/CardCue.tsx";
import { Field } from "../molecules/Field.tsx";
import { CatalogArt, playCover, playCoverOnFocus, playCoverOnPointer, playCoverOnTouch } from "../molecules/CatalogArt.tsx";
import { Notice, PageSkeleton } from "../molecules/Feedback.tsx";
import { isStaticSite } from "../../lib/generate.ts";
import { saveBlob } from "../../lib/download.ts";
import { loadProductCatalog } from "../../lib/catalog-cache.ts";
import type { Language } from "../../lib/preferences.ts";
import "./ProductCatalog.css";

type Catalog = Awaited<ReturnType<typeof loadProductCatalog>>;
type EntryPlacement = {
  entry: CatalogEntry;
  kind: number;
};
type TemplatePreview = {
  slug: string;
  title: string;
  description: string;
  kind: number;
  category?: string;
};
const endpoint = "/api/product-skills";
const sectionCopy: Record<Language, [string, string]>[] = [
  { ru: ["Процессы и выпуск", "Найти узкие места и наладить работу"], en: ["Delivery and workflows", "Find bottlenecks and improve delivery"] },
  { ru: ["Работа в команде", "Договориться о ролях и способах работы"], en: ["Team collaboration", "Agree on roles and ways of working"] },
  { ru: ["Культура и структура", "Разобраться, как устроена организация"], en: ["Culture and structure", "Understand how an organization works"] },
  { ru: ["Управление изменениями", "Спланировать переход к новому"], en: ["Change management", "Plan a transition"] },
  { ru: ["Поиск идей и исследования", "Узнать, что нужно людям"], en: ["Discovery and research", "Find out what people need"] },
  { ru: ["Проверка идей", "Проверить, решает ли идея проблему"], en: ["Idea validation", "Test whether an idea solves the problem"] },
  { ru: ["Развитие продукта", "Выбрать следующее улучшение"], en: ["Product development", "Choose the next improvement"] },
  { ru: ["Управление бэклогом", "Решить, что делать сначала"], en: ["Backlog management", "Decide what to do first"] },
];
const normalize = (value: string) =>
  value.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();

function place(
  branch: CatalogBranch,
  entries: Map<number, CatalogEntry>,
  kind: number,
): EntryPlacement[] {
  const entry = branch.id === undefined ? undefined : entries.get(branch.id);
  return [
    ...(entry ? [{ entry, kind }] : []),
    ...branch.children.flatMap((child) => place(child, entries, kind)),
  ];
}

export function ProductCatalog({
  onOpen,
  onGetMega,
  tourHref,
  language = "ru",
  available = !isStaticSite,
}: {
  onOpen: (skill: SkillPackage) => void;
  onGetMega: () => void;
  tourHref: string;
  language?: Language;
  available?: boolean;
}) {
  const en = language === "en";
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<{ operation: "open"; title: string } | { operation: "download" } | null>(null);
  const [sectionIndex, setSectionIndex] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [opening, setOpening] = useState("");
  const [exporting, setExporting] = useState(false);
  const request = useRef<AbortController | null>(null);
  const methods = useRef<HTMLHeadingElement>(null);
  const categories = useRef<HTMLHeadingElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const previewOpener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!available) {
      setCatalog(null);
      setLoadError(false);
      setPreview(null);
      setOpening("");
      return;
    }
    let active = true;
    loadProductCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
      request.current?.abort();
    };
  }, [available]);

  useEffect(() => {
    const dialog = previewDialog.current;
    if (preview && dialog && !dialog.open) {
      dialog.showModal();
      playCover(dialog, "preview");
    }
  }, [preview]);

  const entries = useMemo(
    () => new Map(catalog?.entries.map((entry) => [entry.id, entry])),
    [catalog],
  );
  const section =
    sectionIndex === null ? undefined : catalog?.sections[sectionIndex];
  const sectionTitle = sectionIndex === null
    ? undefined
    : (sectionCopy[sectionIndex]?.[language][0] ?? section?.title);
  const search = normalize(query);
  const selectedBranches =
    section?.tree
      .map((branch) => ({
        title: branch.title,
        cards: place(branch, entries, sectionIndex ?? 8),
      }))
      .filter((group) => group.cards.length > 0) ?? [];
  const results = useMemo(() => {
    if (!search || !catalog) return [];
    return catalog.entries.flatMap((entry) => {
      const sections = catalog.sections.flatMap((section, index) =>
        section.groups.some((group) => group.ids.includes(entry.id)) ? [index] : [],
      );
      const labels = sections.map((index) => sectionCopy[index]?.[language].join(" ")).join(" ");
      const text = normalize(`${entry.title} ${entry.description} ${entry.categories.join(" ")} ${labels}`);
      return text.includes(search) ? [{ entry, kind: sections[0] ?? 0 }] : [];
    });
  }, [catalog, language, search]);

  function selectSection(index: number | null) {
    setSectionIndex(index);
    setQuery("");
    if (index !== null)
      requestAnimationFrame(() => {
        methods.current?.focus({ preventScroll: true });
        methods.current?.scrollIntoView({ block: "start" });
      });
  }

  function selectTemplate(entry: CatalogEntry, kind: number, opener: HTMLButtonElement) {
    const category = catalog?.sections[kind];
    previewOpener.current = opener;
    setActionError(null);
    setSelectedSlug(entry.slug);
    setPreview({
      slug: entry.slug,
      title: entry.title,
      description: entry.description,
      kind,
      category: sectionCopy[kind]?.[language][0] ?? category?.title,
    });
  }

  function closePreview() {
    request.current?.abort();
    setOpening("");
    setActionError(null);
    setPreview(null);
    const opener = previewOpener.current;
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
  }

  async function open(slug: string, title: string) {
    const controller = new AbortController();
    request.current = controller;
    setOpening(slug);
    setActionError(null);
    try {
      const response = await fetch(`${endpoint}/${encodeURIComponent(slug)}`, {
        signal: controller.signal,
        mode: "same-origin",
      });
      if (!response.ok) throw new Error();
      const skill: SkillPackage = await response.json();
      if (!controller.signal.aborted) onOpen(skill);
    } catch {
      if (!controller.signal.aborted)
        setActionError({ operation: "open", title });
    } finally {
      if (!controller.signal.aborted) setOpening("");
    }
  }

  async function exportSkills() {
    setExporting(true);
    setActionError(null);
    try {
      const response = await fetch(`${endpoint}/download`, {
        mode: "same-origin",
      });
      if (!response.ok) throw new Error();
      saveBlob(await response.blob(), "product-thinking-skills.zip");
    } catch {
      setActionError({ operation: "download" });
    } finally {
      setExporting(false);
    }
  }

  function cards(placements: EntryPlacement[]) {
    return (
      <ul className="product-catalog__grid" aria-label={en ? "Methods" : "Методы"}>
        {placements.map(({ entry, kind }, index) => (
          <li key={`${entry.slug}:${index}`}>
            <button
              type="button"
              className="catalog-method"
              onPointerEnter={playCoverOnPointer}
              onPointerDown={playCoverOnTouch}
              onFocus={playCoverOnFocus}
              onClick={(event) => selectTemplate(entry, kind, event.currentTarget)}
              disabled={Boolean(opening)}
              aria-label={entry.title}
              aria-haspopup="dialog"
              aria-current={selectedSlug === entry.slug ? "true" : undefined}
            >
              <CatalogArt kind={kind} title={entry.title} slug={entry.slug} />
              <strong lang="ru">{entry.title}</strong>
              <CardCue className="catalog-method__arrow" size={17} />
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="product-catalog" aria-labelledby="catalog-heading">
      <header className="product-catalog__heading">
        <div>
          <h1 id="catalog-heading">{en ? "Skill templates" : "Шаблоны скиллов"}</h1>
          <p className="muted">
            {en
              ? "Find a method for your task, adapt the instructions for your agent, and download SKILL.md."
              : "Найдите метод для своей задачи, настройте инструкции для агента и скачайте SKILL.md."}
          </p>
        </div>
        <div className="product-catalog__heading-actions">
          <a className="product-catalog__tour" href={tourHref}>
            {en ? "Product tour" : "Экскурсия по сервису"}
            <ArrowRight size={15} aria-hidden="true" />
          </a>
          {available && catalog && (
            <Button
              type="button"
              onClick={exportSkills}
              disabled={exporting}
            >
              <Download size={16} aria-hidden="true" />{" "}
              {exporting ? (en ? "Preparing ZIP…" : "Готовим архив…") : (en ? "Download all templates" : "Скачать все шаблоны")}
            </Button>
          )}
        </div>
      </header>
      <section className="product-catalog__mega" aria-labelledby="catalog-collection">
        <div className="product-catalog__collection">
          <CatalogArt kind={8} title="UltraMegaSkill.md" compact />
          <div>
            <h2 id="catalog-collection">UltraMegaSkill.md</h2>
            <p>{en ? "Lean Agile Mindset methods in one file." : "Методы Lean Agile Mindset в одном файле."}</p>
          </div>
        </div>
        <Button type="button" variant="primary" aria-haspopup="dialog" onClick={onGetMega}>
          <LockKeyhole size={16} aria-hidden="true" />
          {en ? "Get MegaSkill" : "Получить мегаскилл"}
        </Button>
      </section>
      {!available && (
        <Notice tone="info">
          {en ? "The full template catalog is available in the local desktop installation. " : "Полный каталог шаблонов доступен в локальной версии для компьютера. "}
          <a href="https://github.com/SergeyBukharev/skills_toolkit#запуск-с-rust">{en ? "Local setup instructions" : "Инструкция по запуску"}</a>.
        </Notice>
      )}
      {available && !catalog && !loadError && <PageSkeleton label={en ? "Loading templates" : "Загрузка шаблонов"} />}
      {available && loadError && <Notice tone="error" role="alert">
        {en ? "Could not load your local catalog. Reload the page to try again." : "Не удалось загрузить локальный каталог. Обновите страницу, чтобы повторить."}
      </Notice>}
      {available && actionError && !preview && (
        <Notice tone="error" role="alert" className="product-catalog__notice" onDismiss={() => setActionError(null)} dismissLabel={en ? "Dismiss error" : "Закрыть ошибку"}>
          {actionError.operation === "download"
            ? (en ? "Could not download the ZIP. Try again." : "Не удалось скачать архив. Попробуйте ещё раз.")
            : (en ? `Could not open “${actionError.title}”. Try again.` : `Не удалось открыть «${actionError.title}». Попробуйте ещё раз.`)}
        </Notice>
      )}
      {available && catalog && (
        <>
          <div className="product-catalog__filters">
            <Field label={en ? "Find a template" : "Найти шаблон"}>
              {(id) => (
                <div className="input-icon">
                  <Search size={16} aria-hidden="true" />
                  <input
                    className="ym-disable-keys"
                    id={id}
                    type="search"
                    value={query}
                    placeholder={en ? "For example, interview or Kanban" : "Например, интервью или Канбан"}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
              )}
            </Field>
          </div>
          {search ? (
            <>
              <p className="muted product-catalog__count" role="status">
                {en ? `${results.length} of ${catalog.entries.length} matches` : `Найдено ${results.length} из ${catalog.entries.length}`}
              </p>
              {results.length ? (
                cards(results)
              ) : (
                <p>{en ? "No templates found. Try a method, a task, or a shorter word." : "Шаблоны не найдены. Попробуйте название метода, задачу или более короткое слово."}</p>
              )}
            </>
          ) : (
            <>
              <h2 ref={categories} tabIndex={-1} className="product-catalog__subheading">{en ? "Browse by task" : "Разделы по задачам"}</h2>
              <ul className="product-catalog__sections">
                {catalog.sections.map((item, index) => {
                  const title = sectionCopy[index]?.[language][0] ?? item.title;
                  return (
                    <li key={item.title}>
                      <button
                        type="button"
                        className="catalog-category"
                        onPointerEnter={playCoverOnPointer}
                        onPointerDown={playCoverOnTouch}
                        onFocus={playCoverOnFocus}
                        onClick={(event) => {
                          if (event.detail > 0) playCover(event.currentTarget);
                          selectSection(index);
                        }}
                        aria-pressed={sectionIndex === index}
                      >
                        <CatalogArt kind={index} title={title} />
                        <strong>{title}</strong>
                        <CardCue className="catalog-category__arrow" size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {section && (
                <section
                  className="product-catalog__methods"
                  aria-labelledby="catalog-methods"
                >
                  <div className="product-catalog__methods-heading">
                    <h2 id="catalog-methods" ref={methods} tabIndex={-1}>
                      {sectionTitle}
                    </h2>
                    <Button type="button" variant="ghost" onClick={() => {
                      categories.current?.focus({ preventScroll: true });
                      categories.current?.scrollIntoView({ block: "start" });
                    }}>
                      <ArrowLeft size={15} aria-hidden="true" />
                      {en ? "All categories" : "К разделам"}
                    </Button>
                  </div>
                  {section.description && (
                    <p className="muted" lang="ru">{section.description}</p>
                  )}
                  {selectedBranches.map((group, index) => (
                    <div
                      className="product-catalog__branch"
                      key={`${group.title}:${index}`}
                    >
                      {group.cards.length > 1 && <h3>{group.title}</h3>}
                      {cards(group.cards)}
                    </div>
                  ))}
                </section>
              )}
              {catalog.unmatchedLinks.length > 0 && (
                <details className="product-catalog__missing">
                  <summary>
                    {en ? "Methods with no source file" : "Методы без исходного файла"} (
                    {catalog.unmatchedLinks.length})
                  </summary>
                  <ul>
                    {catalog.unmatchedLinks.map((title) => (
                      <li key={title}>{title}</li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </>
      )}
      {available && preview && (
        <dialog
          ref={previewDialog}
          className="catalog-preview"
          aria-labelledby="template-preview-title"
          aria-describedby="template-preview-description"
          onCancel={(event) => {
            event.preventDefault();
            closePreview();
          }}
          onClose={closePreview}
          onClick={(event) => {
            if (event.target === event.currentTarget) closePreview();
          }}
        >
          <div className="catalog-preview__panel">
            <button
              type="button"
              className="catalog-preview__close"
              aria-label={en ? "Close preview" : "Закрыть предпросмотр"}
              onClick={closePreview}
            >
              <X size={19} aria-hidden="true" />
            </button>
            <div className="catalog-preview__cover">
              <CatalogArt kind={preview.kind} title={preview.title} slug={preview.slug} large />
            </div>
            <div className="catalog-preview__body">
              {preview.category && <p className="catalog-preview__category">{preview.category}</p>}
              <h2 id="template-preview-title" lang="ru">{preview.title}</h2>
              <p className="catalog-preview__label">{en ? "Instructions for the agent" : "Задание агенту"}</p>
              <p id="template-preview-description" lang="ru">{preview.description}</p>
              {actionError?.operation === "open" && (
                <Notice tone="error" role="alert" className="catalog-preview__error">
                  {en ? "Could not open the template. Try again." : "Не удалось открыть шаблон. Попробуйте ещё раз."}
                </Notice>
              )}
              <Button
                type="button"
                variant="primary"
                className="catalog-preview__action"
                disabled={Boolean(opening)}
                onClick={() => open(preview.slug, preview.title)}
              >
                {opening ? (en ? "Opening…" : "Открываем…") : (en ? "Open in editor" : "Открыть в редакторе")}
                <CardCue size={16} fallback={<ArrowRight size={16} />} />
              </Button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
