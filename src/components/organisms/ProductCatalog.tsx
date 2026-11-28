import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Download, Search } from "lucide-react";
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
  const [opening, setOpening] = useState("");
  const [exporting, setExporting] = useState<"catalog" | "mega" | "">("");
  const request = useRef<AbortController | null>(null);
  const methods = useRef<HTMLHeadingElement>(null);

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
              onClick={() => open(entry.slug, entry.title)}
              disabled={Boolean(opening)}
              aria-label={`${en ? "Open" : "Открыть"} ${entry.title}`}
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
                  <ChevronRight size={16} aria-hidden="true" />
                </strong>
                <small lang={opening === entry.slug ? language : "ru"}>
                  {opening === entry.slug ? (en ? "Opening…" : "Открываем…") : entry.description}
                </small>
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
      {actionError && (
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
                          <ChevronRight size={16} aria-hidden="true" />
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
                  onClick={() => open(navSkill.slug, navSkill.title)}
                  disabled={Boolean(opening)}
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
    </section>
  );
}
