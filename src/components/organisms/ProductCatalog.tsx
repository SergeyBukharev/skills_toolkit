import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Download, FileText, Search, X } from "lucide-react";
import type {
  CatalogBranch,
  CatalogEntry,
  SkillPackage,
} from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { CatalogArt } from "../molecules/CatalogArt.tsx";
import { Notice, PageSkeleton } from "../molecules/Feedback.tsx";
import { isStaticSite } from "../../lib/generate.ts";
import { saveBlob } from "../../lib/download.ts";
import { loadProductCatalog } from "../../lib/catalog-cache.ts";
import type { Language } from "../../lib/preferences.ts";
import "./ProductCatalog.css";

type Catalog = Awaited<ReturnType<typeof loadProductCatalog>>;
type EntryPlacement = {
  entry: CatalogEntry;
  ancestors: string[];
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
const englishSections = [
  "Production processes",
  "Team collaboration",
  "Culture and organizational models",
  "Change management",
  "Discovery and research",
  "Idea validation",
  "Product development",
  "Backlog management",
];
const normalize = (value: string) =>
  value.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();

function place(
  branch: CatalogBranch,
  entries: Map<number, CatalogEntry>,
  kind: number,
  ancestors: string[] = [],
): EntryPlacement[] {
  const entry = branch.id === undefined ? undefined : entries.get(branch.id);
  return [
    ...(entry ? [{ entry, ancestors, kind }] : []),
    ...branch.children.flatMap((child) =>
      place(child, entries, kind, [...ancestors, branch.title]),
    ),
  ];
}

export function ProductCatalog({
  onOpen,
  language = "ru",
}: {
  onOpen: (skill: SkillPackage) => void;
  language?: Language;
}) {
  const en = language === "en";
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(!isStaticSite);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<{ operation: "open"; title: string } | { operation: "download" } | null>(null);
  const [sectionIndex, setSectionIndex] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [opening, setOpening] = useState("");
  const [exporting, setExporting] = useState<"catalog" | "mega" | "">("");
  const request = useRef<AbortController | null>(null);
  const methods = useRef<HTMLHeadingElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const previewOpener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isStaticSite) return;
    let active = true;
    loadProductCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      request.current?.abort();
    };
  }, []);

  useEffect(() => {
    const dialog = previewDialog.current;
    if (preview && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>(".template-preview__action")?.focus();
    }
  }, [preview]);

  const entries = useMemo(
    () => new Map(catalog?.entries.map((entry) => [entry.id, entry])),
    [catalog],
  );
  const section =
    sectionIndex === null ? undefined : catalog?.sections[sectionIndex];
  const navSkill = entries.get(1);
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
      const labels = en ? sections.map((index) => englishSections[index]).join(" ") : "";
      const text = normalize(`${entry.title} ${entry.description} ${entry.categories.join(" ")} ${labels}`);
      return text.includes(search) ? [{ entry, ancestors: [], kind: sections[0] ?? 0 }] : [];
    });
  }, [catalog, en, search]);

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
      category: en ? englishSections[kind] || category?.title : category?.title,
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

  async function exportSkills(archive: "catalog" | "mega") {
    setExporting(archive);
    setActionError(null);
    try {
      const path = archive === "catalog" ? "download" : "mega-download";
      const response = await fetch(`${endpoint}/${path}`, {
        mode: "same-origin",
      });
      if (!response.ok) throw new Error();
      saveBlob(
        await response.blob(),
        archive === "catalog"
          ? "product-thinking-skills.zip"
          : "lean-agile-mindset-skill.zip",
      );
    } catch {
      setActionError({ operation: "download" });
    } finally {
      setExporting("");
    }
  }

  function cards(placements: EntryPlacement[]) {
    return (
      <ul className="product-catalog__grid">
        {placements.map(({ entry, ancestors, kind }, index) => (
          <li key={`${entry.slug}:${index}`}>
            <button
              type="button"
              className="product-catalog__card"
              onClick={(event) => selectTemplate(entry, kind, event.currentTarget)}
              disabled={Boolean(opening)}
              aria-label={entry.title}
              aria-haspopup="dialog"
              aria-pressed={selectedSlug === entry.slug}
            >
              <CatalogArt kind={kind} seed={entry.slug} />
              <span className="product-catalog__card-content">
                {ancestors.length > 1 && (
                  <small className="product-catalog__path">
                    {ancestors.join(" → ")}
                  </small>
                )}
                <strong>
                  {entry.title}
                  <span className="product-catalog__card-marker">
                    <ChevronRight size={15} aria-hidden="true" />
                    <Check size={15} aria-hidden="true" />
                  </span>
                </strong>
                <small lang="ru">{entry.description}</small>
              </span>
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
            {en ? "Product thinking practices from Lean Agile Mindset." : "Практики продуктового мышления по оглавлению Lean Agile Mindset."}
          </p>
        </div>
        {catalog && (
          <Button
            type="button"
            onClick={() => exportSkills("catalog")}
            disabled={Boolean(exporting)}
          >
            <Download size={16} aria-hidden="true" />{" "}
            {exporting === "catalog" ? (en ? "Preparing ZIP…" : "Готовим архив…") : (en ? "Download catalog" : "Скачать каталог")}
          </Button>
        )}
      </header>
      {isStaticSite && (
        <Notice tone="info">
          {en ? "The catalog is stored on this computer. " : "Каталог хранится на компьютере. "}
          <a href="http://localhost:4310/#templates">{en ? "Open your local Toolkit" : "Откройте локальный Toolkit"}</a>.
        </Notice>
      )}
      {loading && <PageSkeleton label={en ? "Loading templates" : "Загрузка шаблонов"} />}
      {loadError && <Notice tone="error" role="alert">
        {en ? "Could not load your local catalog. Reload the page to try again." : "Не удалось загрузить локальный каталог. Обновите страницу, чтобы повторить."}
      </Notice>}
      {actionError && !preview && (
        <Notice tone="error" role="alert" className="product-catalog__notice" onDismiss={() => setActionError(null)} dismissLabel={en ? "Dismiss error" : "Закрыть ошибку"}>
          {actionError.operation === "download"
            ? (en ? "Could not download the ZIP. Try again." : "Не удалось скачать архив. Попробуйте ещё раз.")
            : (en ? `Could not open “${actionError.title}”. Try again.` : `Не удалось открыть «${actionError.title}». Попробуйте ещё раз.`)}
        </Notice>
      )}
      {catalog && (
        <>
          <div className="product-catalog__mega">
            <div>
              <h2>Lean Agile Mindset</h2>
              <p>
                {en
                  ? `One skill for choosing and combining methods. Includes all ${catalog.entries.length} practices, use cases, and references.`
                  : `Один скилл для выбора и сочетания методов. Внутри все ${catalog.entries.length} практик, сценарии применения и референсы.`}
              </p>
            </div>
            <div className="product-catalog__actions">
              <Button
                type="button"
                variant="primary"
                onClick={() => open("mega", "Lean Agile Mindset")}
                disabled={Boolean(opening)}
              >
                {en ? "Open mega-skill" : "Открыть мегаскилл"}
              </Button>
              <Button
                type="button"
                onClick={() => exportSkills("mega")}
                disabled={Boolean(exporting)}
              >
                <Download size={16} aria-hidden="true" />{" "}
                {exporting === "mega" ? (en ? "Preparing ZIP…" : "Готовим архив…") : (en ? "Download mega-skill" : "Скачать мегаскилл")}
              </Button>
            </div>
          </div>
          <div className="product-catalog__filters">
            <Field label={en ? "Search templates" : "Поиск по шаблонам"}>
              {(id) => (
                <div className="input-icon">
                  <Search size={16} aria-hidden="true" />
                  <input
                    id={id}
                    type="search"
                    value={query}
                    placeholder={en ? "Try JTBD or validation" : "Например, JTBD или приоритизация"}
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
                <p>{en ? "No matches. Try a different term." : "Ничего не найдено. Попробуйте другое название."}</p>
              )}
            </>
          ) : (
            <>
              <h2 className="product-catalog__subheading">{en ? "Categories" : "Разделы"}</h2>
              <ul className="product-catalog__grid product-catalog__grid--sections">
                {catalog.sections.map((item, index) => (
                  <li key={item.title}>
                    <button
                      type="button"
                      className="product-catalog__card"
                      onClick={() => selectSection(index)}
                      aria-pressed={sectionIndex === index}
                    >
                      <CatalogArt kind={index} seed={item.title} />
                      <span className="product-catalog__card-content">
                        <strong>
                          {en ? englishSections[index] || item.title : item.title}
                          <span className="product-catalog__card-marker">
                            <ChevronRight size={15} aria-hidden="true" />
                            <Check size={15} aria-hidden="true" />
                          </span>
                        </strong>
                        <small>
                          {en ? "Methods: " : "Методов: "}
                          {
                            new Set(item.groups.flatMap((group) => group.ids))
                              .size
                          }
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {section && (
                <section
                  className="product-catalog__methods"
                  aria-labelledby="catalog-methods"
                >
                  <h2 id="catalog-methods" ref={methods} tabIndex={-1}>
                    {en && sectionIndex !== null ? englishSections[sectionIndex] || section.title : section.title}
                  </h2>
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
              {navSkill && (
                <Button
                  type="button"
                  className="product-catalog__navigator"
                  onClick={(event) => selectTemplate(navSkill, 8, event.currentTarget)}
                  disabled={Boolean(opening)}
                  aria-haspopup="dialog"
                >
                  {en ? "Open contents skill" : "Открыть скилл по оглавлению"}
                </Button>
              )}
              {catalog.unmatchedLinks.length > 0 && (
                <details className="product-catalog__missing">
                  <summary>
                    {en ? "Missing files in source contents" : "Ссылки из оглавления без файла"} (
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
      {preview && (
        <dialog
          ref={previewDialog}
          className="template-preview"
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
          <div className="template-preview__panel">
            <div className="template-preview__cover">
              <CatalogArt kind={preview.kind} seed={preview.slug} interactive={false} />
              <button
                type="button"
                className="template-preview__close"
                aria-label={en ? "Close preview" : "Закрыть обложку"}
                onClick={closePreview}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="template-preview__body">
              {preview.category && <p className="template-preview__category">{preview.category}</p>}
              <h2 id="template-preview-title" lang="ru">{preview.title}</h2>
              <p id="template-preview-description" lang="ru">{preview.description}</p>
              {actionError?.operation === "open" && (
                <Notice tone="error" role="alert" className="template-preview__error">
                  {en ? "Could not open the template. Try again." : "Не удалось открыть шаблон. Попробуйте ещё раз."}
                </Notice>
              )}
              <Button
                type="button"
                variant="primary"
                className="template-preview__action"
                disabled={Boolean(opening)}
                onClick={() => open(preview.slug, preview.title)}
              >
                <FileText size={17} aria-hidden="true" />
                {opening ? (en ? "Opening…" : "Открываем…") : (en ? "Open in editor" : "Открыть в редакторе")}
              </Button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
