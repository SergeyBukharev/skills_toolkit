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
  ExternalLink,
} from "lucide-react";
import type { SkillPackage, Target } from "../../../shared/types.ts";
import type { GenerationStage } from "../../../shared/generation-progress.ts";
import { Button } from "../atoms/Button.tsx";
import { Badge } from "../atoms/Badge.tsx";
import { Notice, Skeleton } from "../molecules/Feedback.tsx";
import { VoiceControl } from "../molecules/VoiceControl.tsx";
import { SelectMenu } from "../molecules/SelectMenu.tsx";
import { BuildProgress } from "../molecules/BuildProgress.tsx";
import { downloadMarkdown, downloadPackage } from "../../lib/download.ts";
import { englishResearchWarning } from "../../lib/generation-feedback.ts";
import "./SkillEditor.css";

const Markdown = lazy(() => import("react-markdown"));
const views = ["edit", "preview", "code"] as const;
type EditorView = (typeof views)[number];

const copy = {
  ru: {
    packageHeading: "Инструкции для агента",
    subagentHeading: "Скилл субагента",
    example: "Пример",
    ai: "Черновик с ИИ",
    template: "Из каталога",
    sourcesOnly: "Черновик",
    file: "Файл пакета",
    copy: "Копировать текущий файл",
    copied: "Скопировано",
    copyError: "Не удалось скопировать файл. Выделите текст в редакторе и скопируйте вручную.",
    zipSuccess: "Скачивание ZIP началось.",
    markdownSuccess: "Скачивание SKILL.md началось.",
    markdownError: "Не удалось передать SKILL.md браузеру. Повторите попытку.",
    zipError: "Не удалось создать архив. Скачайте SKILL.md и повторите попытку.",
    views: "Вид документа",
    edit: "Редактор",
    preview: "Просмотр",
    code: "Исходник",
    editor: "Редактор Markdown",
    markdownPreview: "Предпросмотр Markdown",
    loadingPreview: "Загружаем просмотр…",
    markdownSource: "Содержимое Markdown",
    filesCount: "Файлы",
    sourcesCount: "Источники",
    characters: "Символы",
    warnings: "Ограничения поиска",
    manualSource: "Вставленный текст",
    exportTarget: "Для установки в",
    generic: "Других агентов",
    save: "Сохранить",
    saveToLibrary: "Сохранить в библиотеку",
    downloadSkill: "Скачать SKILL.md",
    downloadZip: "Скачать ZIP",
    downloading: "Собираем ZIP…",
    guide: "Как установить скилл и субагента",
  },
  en: {
    packageHeading: "Instructions for the agent",
    subagentHeading: "Subagent skill",
    example: "Example",
    ai: "AI-assisted draft",
    template: "From the catalog",
    sourcesOnly: "Draft",
    file: "Package file",
    copy: "Copy current file",
    copied: "Copied",
    copyError: "Couldn’t copy the file. Select the text in the editor and copy it manually.",
    zipSuccess: "ZIP download started.",
    markdownSuccess: "SKILL.md download started.",
    markdownError: "Couldn’t hand off SKILL.md. Try again.",
    zipError: "Couldn’t create the ZIP. Download SKILL.md and try again.",
    views: "Document view",
    edit: "Editor",
    preview: "Preview",
    code: "Source",
    editor: "Markdown editor",
    markdownPreview: "Markdown preview",
    loadingPreview: "Loading preview…",
    markdownSource: "Markdown source",
    filesCount: "Files",
    sourcesCount: "Sources",
    characters: "Characters",
    warnings: "Research limitations",
    manualSource: "Pasted text",
    exportTarget: "Install in",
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
  generationStage = "reading",
  generated = false,
}: {
  pkg: SkillPackage;
  onEdit: (path: string, value: string) => void;
  onSave: () => void;
  busy: boolean;
  onNotice: (text: string, tone?: "success" | "error") => void;
  language?: "ru" | "en";
  guideHref?: string;
  generationStage?: GenerationStage;
  generated?: boolean;
}) {
  const t = copy[language];
  const [path, setPath] = useState("SKILL.md");
  const [view, setView] = useState<EditorView>("edit");
  const [animateTab, setAnimateTab] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{ file: string } | null>(null);
  const [archiveProgress, setArchiveProgress] = useState<number | null>(null);
  const [handedOff, setHandedOff] = useState<"zip" | "markdown" | null>(null);
  const handoffTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [target, setTarget] = useState<Target>(pkg.target);
  const markdownField = useRef<HTMLTextAreaElement>(null);
  const editorId = useId();
  const panelId = `${editorId}-panel`;
  const selected = pkg.files[path] === undefined ? "SKILL.md" : path;
  const text = pkg.files[selected];
  const fileOptions = Object.keys(pkg.files).map((file) => ({
    value: file,
    label: file,
    searchText: file.split("/").at(-1),
  }));
  const exportOptions: { value: Target; label: string }[] = [
    { value: "codex", label: "Codex" },
    { value: "claude", label: "Claude" },
    { value: "generic", label: t.generic },
  ];
  const activeTab = views.indexOf(view);
  const copied = copyFeedback?.file === selected;

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  useEffect(() => () => clearTimeout(handoffTimer.current), []);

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
  function handoff(format: "zip" | "markdown") {
    clearTimeout(handoffTimer.current);
    setHandedOff(format);
    handoffTimer.current = setTimeout(() => setHandedOff(null), 1050);
    onNotice(format === "zip" ? t.zipSuccess : t.markdownSuccess, "success");
  }

  function markdown() {
    try {
      downloadMarkdown(pkg.files["SKILL.md"]);
      handoff("markdown");
    } catch {
      onNotice(t.markdownError, "error");
    }
  }

  async function zip() {
    if (archiveProgress !== null) return;
    try {
      setHandedOff(null);
      setArchiveProgress(0);
      await downloadPackage(pkg, target, (percent) => {
        setArchiveProgress(Math.min(100, Math.floor(percent)));
      });
      handoff("zip");
    } catch {
      onNotice(t.zipError, "error");
    } finally {
      setArchiveProgress(null);
    }
  }
  return (
    <section
      className="result-panel"
      aria-labelledby="result-heading"
      data-generated={generated && !busy}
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
        <SelectMenu
          className="editor-file-select"
          label={t.file}
          value={selected}
          options={fileOptions}
          onChange={setPath}
          icon={<FileCode2 size={17} aria-hidden="true" />}
          monospace
          menuWidth={420}
        />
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
        className={`editor editor--${busy ? "loading" : view}${busy ? "" : " ym-hide-content"}`}
        key={selected}
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${editorId}-${view}`}
      >
        {busy ? (
            <BuildProgress stage={generationStage} language={language} />
        ) : view === "edit" ? (
          <textarea
            className="ym-disable-keys"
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
                  h1: ({ children }) => <h3 className="skill-preview-title">{children}</h3>,
                  h2: ({ children }) => <h4 className="skill-preview-section">{children}</h4>,
                  h3: ({ children }) => <h5>{children}</h5>,
                  h4: ({ children }) => <h6>{children}</h6>,
                  h5: ({ children }) => <h6>{children}</h6>,
                  img: ({ src, alt, title }) => <img src={src} alt={alt ?? ""} title={title} loading="lazy" decoding="async" />,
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
                      <a href={href} target="_blank" rel="noreferrer" className="ym-disable-tracklink">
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
      </div>
      <div className="editor-voice">
        <VoiceControl disabled={busy} prepareField={editForDictation} language={language} />
      </div>
      <div className="editor-status">
        <span>
          <Braces size={14} aria-hidden="true" />
          {t.filesCount} · {fileOptions.length}
        </span>
        <span className={pkg.sourceNote ? "ym-hide-content" : undefined} title={pkg.sourceNote || undefined}>
          {pkg.sourceNote || `${t.characters} · ${new Intl.NumberFormat(language).format(text.length)}`}
        </span>
      </div>
      {pkg.warnings.length > 0 && (
        <details className="result-warnings">
          <summary>{t.warnings} ({pkg.warnings.length})</summary>
          <Notice tone="warning">
            <ul className="ym-hide-content">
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
          <ul className="ym-hide-content">
            {pkg.pages.map((page) => (
              <li key={page.url || page.title}>
                {page.url ? (
                  <a href={page.url} target="_blank" rel="noreferrer" className="ym-disable-tracklink">
                    {page.title}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ) : <span>{page.title}</span>}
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
          <SelectMenu
            id="export-target"
            label={t.exportTarget}
            value={target}
            options={exportOptions}
            onChange={setTarget}
          />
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
          <Button onClick={markdown} disabled={busy} className="skill-download" data-transfer={handedOff === "markdown" ? "sent" : undefined}>
          <FileText size={16} aria-hidden="true" />
          <span>{t.downloadSkill}</span>
            {handedOff === "markdown" ? <Check size={15} aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
        </Button>
          <Button variant="dark" onClick={zip} disabled={busy} aria-disabled={archiveProgress !== null || undefined} aria-label={t.downloadZip} className="skill-download" data-transfer={handedOff === "zip" ? "sent" : undefined}>
            {archiveProgress !== null && (
              <span className="skill-download__progress" aria-hidden="true">
                <span style={{ transform: `scaleX(${archiveProgress / 100})` }} />
              </span>
            )}
            {handedOff === "zip" ? <Check size={17} aria-hidden="true" /> : <FolderArchive size={17} aria-hidden="true" />}
            {archiveProgress === null ? t.downloadZip : t.downloading}
        </Button>
          {archiveProgress !== null && (
            <progress className="skill-download__accessible-progress" aria-label={t.downloading} max={100} value={archiveProgress} />
          )}
      </div>
      <p className="export-note">
        <a href={guideHref}>{t.guide}</a>
      </p>
    </section>
  );
}
