import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  Check,
  Copy,
  Ellipsis,
  Eye,
  FileCode2,
  FolderArchive,
  Pencil,
  Save,
  FileText,
  ExternalLink,
} from "lucide-react";
import type { SkillPackage, Target } from "../../../shared/types.ts";
import type { GenerationStage } from "../../../shared/generation-progress.ts";
import { Button } from "../atoms/Button.tsx";
import { Notice, Skeleton } from "../molecules/Feedback.tsx";
import { VoiceControl } from "../molecules/VoiceControl.tsx";
import { SelectMenu } from "../molecules/SelectMenu.tsx";
import { BuildProgress } from "../molecules/BuildProgress.tsx";
import { downloadMarkdown, downloadPackage } from "../../lib/download.ts";
import { englishResearchWarning } from "../../lib/generation-feedback.ts";
import "./SkillEditor.css";

const Markdown = lazy(() => import("react-markdown"));
type EditorView = "edit" | "preview" | "code";

const copy = {
  ru: {
    packageHeading: "Редактор",
    subagentHeading: "Редактор субагента",
    example: "Пример",
    ai: "Черновик с ИИ",
    more: "Действия с файлом",
    file: "Файл пакета",
    copy: "Копировать текущий файл",
    copied: "Скопировано",
    copyError: "Не удалось скопировать файл. Выделите текст в редакторе и скопируйте вручную.",
    zipSuccess: "Скачивание ZIP началось.",
    markdownSuccess: "Скачивание SKILL.md началось.",
    markdownError: "Не удалось передать SKILL.md браузеру. Повторите попытку.",
    zipError: "Не удалось создать архив. Скачайте SKILL.md и повторите попытку.",
    edit: "Редактировать",
    preview: "Просмотр",
    code: "Исходник Markdown",
    editor: "Редактор Markdown",
    markdownPreview: "Предпросмотр Markdown",
    loadingPreview: "Загружаем просмотр…",
    markdownSource: "Содержимое Markdown",
    sourcesCount: "Источники",
    warnings: "Ограничения поиска",
    manualSource: "Вставленный текст",
    exportTarget: "Для установки в",
    generic: "Других агентов",
    saveToLibrary: "Сохранить в библиотеку",
    downloadSkill: "Скачать SKILL.md",
    downloadZip: "Скачать ZIP",
    downloading: "Собираем ZIP…",
    guide: "Как установить скилл и субагента",
  },
  en: {
    packageHeading: "Editor",
    subagentHeading: "Subagent editor",
    example: "Example",
    ai: "AI-assisted draft",
    more: "File actions",
    file: "Package file",
    copy: "Copy current file",
    copied: "Copied",
    copyError: "Couldn’t copy the file. Select the text in the editor and copy it manually.",
    zipSuccess: "ZIP download started.",
    markdownSuccess: "SKILL.md download started.",
    markdownError: "Couldn’t hand off SKILL.md. Try again.",
    zipError: "Couldn’t create the ZIP. Download SKILL.md and try again.",
    edit: "Edit Markdown",
    preview: "Preview",
    code: "Markdown source",
    editor: "Markdown editor",
    markdownPreview: "Markdown preview",
    loadingPreview: "Loading preview…",
    markdownSource: "Markdown source",
    sourcesCount: "Sources",
    warnings: "Research limitations",
    manualSource: "Pasted text",
    exportTarget: "Install in",
    generic: "Other agents",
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
  const [archiveProgress, setArchiveProgress] = useState<number | null>(null);
  const [archiveSent, setArchiveSent] = useState(false);
  const handoffTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [target, setTarget] = useState<Target>(pkg.target);
  const markdownField = useRef<HTMLTextAreaElement>(null);
  const actions = useRef<HTMLDetailsElement>(null);
  const actionTrigger = useRef<HTMLElement>(null);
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
  const viewAction = view === "edit" ? t.preview : t.edit;
  const ViewIcon = view === "edit" ? Eye : Pencil;
  const provenance = pkg.mode === "example" ? t.example : pkg.mode === "ai" ? t.ai : null;

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const menu = actions.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  useEffect(() => () => clearTimeout(handoffTimer.current), []);

  function runAction(action?: () => void) {
    if (actions.current) actions.current.open = false;
    actionTrigger.current?.focus({ preventScroll: true });
    action?.();
  }

  function editForDictation() {
    if (view !== "edit") {
      flushSync(() => setView("edit"));
      const field = markdownField.current;
      if (field)
        field.setSelectionRange(field.value.length, field.value.length);
    }
    return markdownField.current;
  }
  async function copyFile() {
    try {
      await navigator.clipboard.writeText(text);
      onNotice(t.copied);
    } catch {
      onNotice(t.copyError, "error");
    }
  }
  function markdown() {
    try {
      downloadMarkdown(pkg.files["SKILL.md"]);
      onNotice(t.markdownSuccess);
    } catch {
      onNotice(t.markdownError, "error");
    }
  }

  async function zip() {
    if (archiveProgress !== null) return;
    try {
      clearTimeout(handoffTimer.current);
      setArchiveSent(false);
      setArchiveProgress(0);
      await downloadPackage(pkg, target, (percent) => {
        setArchiveProgress(Math.min(100, Math.floor(percent)));
      });
      setArchiveSent(true);
      handoffTimer.current = setTimeout(() => setArchiveSent(false), 1050);
      onNotice(t.zipSuccess);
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
        <h2 id="result-heading" tabIndex={-1}>
          {pkg.subagentRole ? t.subagentHeading : t.packageHeading}
        </h2>
        {provenance && <span>{provenance}</span>}
      </div>
      <div className="editor-sheet">
        <div className="editor-toolbar">
          <SelectMenu
            className="editor-file-select"
            label={t.file}
            value={selected}
            options={fileOptions}
            onChange={setPath}
            disabled={busy}
            monospace
            menuWidth={420}
          />
          <div className="editor-toolbar__actions">
            <button
              className="editor-control"
              type="button"
              aria-label={viewAction}
              title={viewAction}
              disabled={busy}
              onClick={() => setView(view === "edit" ? "preview" : "edit")}
            >
              <ViewIcon size={17} aria-hidden="true" />
            </button>
            <button
              className="editor-control"
              type="button"
              aria-label={t.saveToLibrary}
              title={t.saveToLibrary}
              disabled={busy}
              onClick={onSave}
            >
              <Save size={17} aria-hidden="true" />
            </button>
            <details
              className="editor-more"
              ref={actions}
              onKeyDown={(event) => {
                if (event.key !== "Escape" || !event.currentTarget.open) return;
                event.preventDefault();
                event.stopPropagation();
                runAction();
              }}
            >
              <summary className="editor-control" ref={actionTrigger} aria-label={t.more} title={t.more}>
                <Ellipsis size={19} aria-hidden="true" />
              </summary>
              <div className="editor-more__panel">
                <button type="button" disabled={busy} onClick={() => runAction(copyFile)}>
                  <Copy size={16} aria-hidden="true" /> {t.copy}
                </button>
                <button type="button" disabled={busy} onClick={() => runAction(() => setView("code"))}>
                  <FileCode2 size={16} aria-hidden="true" /> {t.code}
                </button>
                <button type="button" disabled={busy} onClick={() => runAction(markdown)}>
                  <FileText size={16} aria-hidden="true" /> {t.downloadSkill}
                </button>
                <a href={guideHref} onClick={() => { if (actions.current) actions.current.open = false; }}>
                  <ExternalLink size={16} aria-hidden="true" /> {t.guide}
                </a>
              </div>
            </details>
          </div>
        </div>
        <div
          className={`editor editor--${busy ? "loading" : view}${busy ? "" : " ym-hide-content"}`}
          key={selected}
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
      </div>
      <div className="editor-export">
        <div className="editor-export__format">
          <label htmlFor="export-target">{t.exportTarget}</label>
          <SelectMenu
            id="export-target"
            label={t.exportTarget}
            value={target}
            options={exportOptions}
            onChange={setTarget}
            disabled={busy || archiveProgress !== null}
          />
        </div>
        <Button
          variant="dark"
          onClick={zip}
          disabled={busy}
          aria-disabled={archiveProgress !== null || undefined}
          aria-label={t.downloadZip}
          className="skill-download"
          data-transfer={archiveSent ? "sent" : undefined}
        >
          {archiveProgress !== null && (
            <span className="skill-download__progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${archiveProgress / 100})` }} />
            </span>
          )}
          {archiveSent ? <Check size={17} aria-hidden="true" /> : <FolderArchive size={17} aria-hidden="true" />}
          {archiveProgress === null ? t.downloadZip : t.downloading}
        </Button>
        {archiveProgress !== null && (
          <progress className="skill-download__accessible-progress" aria-label={t.downloading} max={100} value={archiveProgress} />
        )}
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
    </section>
  );
}
