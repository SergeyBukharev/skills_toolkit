import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Save,
  Braces,
  FileText,
  LoaderCircle,
  ExternalLink,
} from "lucide-react";
import type { SkillPackage, Target } from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { Badge } from "../atoms/Badge.tsx";
import { Notice, Skeleton } from "../molecules/Feedback.tsx";
import { VoiceControl } from "../molecules/VoiceControl.tsx";
import { downloadMarkdown, downloadPackage } from "../../lib/download.ts";
import { englishResearchWarning } from "../../lib/generation-feedback.ts";
import "./SkillEditor.css";

const Markdown = lazy(() => import("react-markdown"));
const views = ["edit", "preview", "code"] as const;
type EditorView = (typeof views)[number];

const copy = {
  ru: {
    packageHeading: "Пакет скилла",
    subagentHeading: "Скилл субагента",
    example: "Пример",
    ai: "AI + источники",
    template: "Из каталога",
    sourcesOnly: "По источникам",
    file: "Файл пакета",
    copy: "Копировать текущий файл",
    copied: "Скопировано",
    copyError: "Не удалось скопировать файл. Выделите текст в редакторе и скопируйте вручную.",
    zipSuccess: "ZIP готов к скачиванию.",
    zipError: "Не удалось создать архив. Скачайте SKILL.md и повторите попытку.",
    views: "Вид документа",
    edit: "Редактор",
    preview: "Просмотр",
    code: "Исходник",
    building: "Собираем скилл",
    reading: "Читаем страницы. Это может занять до двух минут.",
    editor: "Редактор Markdown",
    markdownPreview: "Предпросмотр Markdown",
    loadingPreview: "Загружаем просмотр…",
    markdownSource: "Содержимое Markdown",
    filesCount: "Файлы",
    sourcesCount: "Источники",
    characters: "Символы",
    exampleStatus: "Пример для редактирования",
    warnings: "Ограничения поиска",
    manualSource: "Вставленный текст",
    exportTarget: "Экспорт для",
    generic: "Других агентов",
    save: "Сохранить",
    saveToLibrary: "Сохранить в библиотеку",
    downloadSkill: "Скачать SKILL.md",
    downloadZip: "Скачать ZIP",
    downloading: "Собираем ZIP…",
    guide: "Как установить скилл и субагента",
  },
  en: {
    packageHeading: "Skill package",
    subagentHeading: "Subagent skill",
    example: "Example",
    ai: "AI + sources",
    template: "From the catalog",
    sourcesOnly: "From sources",
    file: "Package file",
    copy: "Copy current file",
    copied: "Copied",
    copyError: "Couldn’t copy the file. Select the text in the editor and copy it manually.",
    zipSuccess: "ZIP is ready to download.",
    zipError: "Couldn’t create the ZIP. Download SKILL.md and try again.",
    views: "Document view",
    edit: "Editor",
    preview: "Preview",
    code: "Source",
    building: "Building your skill",
    reading: "Reading the pages. This can take up to two minutes.",
    editor: "Markdown editor",
    markdownPreview: "Markdown preview",
    loadingPreview: "Loading preview…",
    markdownSource: "Markdown source",
    filesCount: "Files",
    sourcesCount: "Sources",
    characters: "Characters",
    exampleStatus: "Example you can edit",
    warnings: "Research limitations",
    manualSource: "Pasted text",
    exportTarget: "Export for",
    generic: "Other agents",
    save: "Save",
    saveToLibrary: "Save to library",
    downloadSkill: "Download SKILL.md",
    downloadZip: "Download ZIP",
    downloading: "Creating ZIP…",
    guide: "How to install a skill or subagent",
  },
};

function relativeFile(
  href: string | undefined,
  from: string,
  files: SkillPackage["files"],
) {
  if (!href || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return undefined;
  try {
    const path = decodeURIComponent(
      new URL(href, `https://skill.invalid/${from}`).pathname.slice(1),
    );
    return Object.hasOwn(files, path) ? path : undefined;
  } catch {
    return undefined;
  }
}

export function SkillEditor({
  pkg,
  onEdit,
  onSave,
  busy,
  onNotice,
  language = "ru",
  guideHref = "#guide",
}: {
  pkg: SkillPackage;
  onEdit: (path: string, value: string) => void;
  onSave: () => void;
  busy: boolean;
  onNotice: (text: string, tone?: "success" | "error") => void;
  language?: "ru" | "en";
  guideHref?: string;
}) {
  const t = copy[language];
  const [path, setPath] = useState("SKILL.md");
  const [view, setView] = useState<EditorView>("edit");
  const [animateTab, setAnimateTab] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{ file: string } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [target, setTarget] = useState<Target>(pkg.target);
  const markdownField = useRef<HTMLTextAreaElement>(null);
  const editorId = useId();
  const panelId = `${editorId}-panel`;
  const selected = pkg.files[path] === undefined ? "SKILL.md" : path;
  const text = pkg.files[selected];
  const activeTab = views.indexOf(view);
  const copied = copyFeedback?.file === selected;

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  function changeView(next: EditorView, animate: boolean) {
    setAnimateTab(animate);
    setView(next);
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const { key } = event;
    if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End")
      return;
    const index = {
      ArrowLeft: (activeTab + views.length - 1) % views.length,
      ArrowRight: (activeTab + 1) % views.length,
      Home: 0,
      End: views.length - 1,
    }[key];
    event.preventDefault();
    changeView(views[index], false);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  }

  function editForDictation() {
    if (view !== "edit") {
      flushSync(() => changeView("edit", false));
      const field = markdownField.current;
      if (field)
        field.setSelectionRange(field.value.length, field.value.length);
    }
    return markdownField.current;
  }
  async function copyFile() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback({ file: selected });
    } catch {
      onNotice(t.copyError, "error");
    }
  }
  async function zip() {
    try {
      setDownloading(true);
      await downloadPackage(pkg, target);
      onNotice(t.zipSuccess, "success");
    } catch {
      onNotice(t.zipError, "error");
    } finally {
      setDownloading(false);
    }
  }
  return (
    <section
      className="result-panel"
      aria-labelledby="result-heading"
      aria-busy={busy}
    >
      <div className="result-panel__heading">
        <div>
          <h2 id="result-heading" tabIndex={-1}>
            {pkg.subagentRole ? t.subagentHeading : t.packageHeading}
          </h2>
        </div>
        <Badge tone={pkg.mode === "example" ? "neutral" : "success"}>
          {pkg.mode === "example"
            ? t.example
            : pkg.mode === "ai"
              ? t.ai
              : pkg.mode === "template"
                ? t.template
                : t.sourcesOnly}
        </Badge>
      </div>
      <div className="editor-toolbar">
        <div className="file-picker">
          <FileCode2 size={17} aria-hidden="true" />
          <select
            aria-label={t.file}
            value={selected}
            onChange={(e) => setPath(e.target.value)}
          >
            {Object.keys(pkg.files).map((file) => (
              <option key={file} value={file}>
                {file}
              </option>
            ))}
          </select>
        </div>
        <div className="editor-copy">
          <button
            className="icon-button editor-copy__button"
            type="button"
            data-copied={copied}
            aria-label={t.copy}
            disabled={busy}
            onClick={copyFile}
          >
            <Copy className="editor-copy__icon" size={17} aria-hidden="true" />
            <Check className="editor-copy__check" size={17} aria-hidden="true" />
          </button>
          <span className="editor-copy__status" role="status">
            {copied ? t.copied : ""}
          </span>
        </div>
      </div>
      <div className="editor-viewbar">
        <div
          className="editor-tabs"
          role="tablist"
          aria-label={t.views}
          data-selected={activeTab}
          data-animate={animateTab}
          onKeyDown={handleTabKey}
        >
          <span className="editor-tabs__indicator" aria-hidden="true" />
          {views.map((option) => (
            <button
              className="editor-tabs__tab"
              key={option}
              id={`${editorId}-${option}`}
              type="button"
              role="tab"
              aria-selected={option === view}
              aria-controls={panelId}
              tabIndex={option === view ? 0 : -1}
              onClick={(event) => changeView(option, event.detail > 0)}
            >
              {t[option]}
            </button>
          ))}
        </div>
      </div>
      <div
        className={`editor editor--${busy ? "loading" : view}`}
        key={selected}
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${editorId}-${view}`}
      >
        {busy ? (
          <div className="editor-loading" role="status">
            <LoaderCircle className="spin" size={30} aria-hidden="true" />
            <strong>{t.building}</strong>
            <p>{t.reading}</p>
          </div>
        ) : view === "edit" ? (
          <textarea
            ref={markdownField}
            aria-label={t.editor}
            data-dictation
            spellCheck={false}
            value={text}
            onChange={(e) => onEdit(selected, e.target.value)}
          />
        ) : view === "preview" ? (
          <article
            className="markdown-preview"
            tabIndex={0}
            aria-label={t.markdownPreview}
          >
            <Suspense
              fallback={
                <div className="editor-preview-skeleton" role="status">
                  <span>{t.loadingPreview}</span>
                  <Skeleton />
                  <Skeleton />
                  <Skeleton />
                </div>
              }
            >
              <Markdown
                components={{
                  a: ({ href, children }) => {
                    const file = relativeFile(href, selected, pkg.files);
                    return file ? (
                      <a
                        href={`#file-${file}`}
                        onClick={(event) => {
                          event.preventDefault();
                          setPath(file);
                        }}
                      >
                        {children}
                      </a>
                    ) : (
                      <a href={href} target="_blank" rel="noreferrer">
                        {children}
                      </a>
                    );
                  },
                }}
              >
                {text}
              </Markdown>
            </Suspense>
          </article>
        ) : (
          <div
            className="code-content"
            tabIndex={0}
            aria-label={t.markdownSource}
          >
            {text.split("\n").map((line, i) => (
              <div className="code-line" key={i}>
                <span className="code-line__number" aria-hidden="true">
                  {i + 1}
                </span>
                <code
                  className={
                    line.startsWith("#")
                      ? "code-heading"
                      : line.startsWith("---")
                        ? "code-divider"
                        : /^(name|description):/.test(line)
                          ? "code-property"
                          : line.startsWith("- ")
                            ? "code-list"
                            : ""
                  }
                >
                  {line || " "}
                </code>
              </div>
            ))}
          </div>
        )}
        <div className="editor-voice">
          <VoiceControl disabled={busy} prepareField={editForDictation} language={language} />
        </div>
      </div>
      <div className="editor-status">
        <span>
          <Braces size={14} aria-hidden="true" />
          {t.filesCount} · {Object.keys(pkg.files).length}
        </span>
        <span>
          {pkg.mode === "example"
            ? t.exampleStatus
            : pkg.sourceNote ||
              `${t.sourcesCount} ${pkg.pages.length} · ${t.characters} ${new Intl.NumberFormat(language).format(text.length)}`}
        </span>
      </div>
      {pkg.warnings.length > 0 && (
        <details className="result-warnings">
          <summary>{t.warnings} ({pkg.warnings.length})</summary>
          <Notice tone="warning">
            <ul>
              {pkg.warnings.map((w, i) => (
                <li key={i}>{language === "en" ? englishResearchWarning(w) : w}</li>
              ))}
            </ul>
          </Notice>
        </details>
      )}
      {pkg.pages.length > 0 && (
        <details className="source-list">
          <summary>{t.sourcesCount} ({pkg.pages.length})</summary>
          <ul>
            {pkg.pages.map((page) => (
              <li key={page.url}>
                <a href={page.url} target="_blank" rel="noreferrer">
                  {page.title}
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
                <small>
                  {page.method === "manual" ? t.manualSource : page.url}
                </small>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="export-row">
        <div className="export-format">
          <label htmlFor="export-target">{t.exportTarget}</label>
          <select
            id="export-target"
            value={target}
            onChange={(e) => setTarget(e.target.value as Target)}
          >
            <option value="codex">Codex</option>
            <option value="claude">Claude</option>
            <option value="generic">{t.generic}</option>
          </select>
        </div>
        <Button
          variant="ghost"
          onClick={onSave}
          disabled={busy}
          aria-label={t.saveToLibrary}
        >
          <Save size={16} aria-hidden="true" />
          {t.save}
        </Button>
      </div>
      <div className="download-row">
        <Button
          onClick={() => downloadMarkdown(pkg.files["SKILL.md"])}
          disabled={busy}
        >
          <FileText size={16} aria-hidden="true" />
          <span>{t.downloadSkill}</span>
          <Download size={15} aria-hidden="true" />
        </Button>
        <Button variant="dark" onClick={zip} disabled={busy || downloading}>
          {downloading ? (
            <LoaderCircle size={17} className="spin" aria-hidden="true" />
          ) : (
            <FolderArchive size={17} aria-hidden="true" />
          )}
          {downloading ? t.downloading : t.downloadZip}
        </Button>
      </div>
      <p className="export-note">
        <a href={guideHref}>{t.guide}</a>
      </p>
    </section>
  );
}
