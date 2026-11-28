import { lazy, Suspense, useRef, useState } from "react";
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
import { Segmented } from "../molecules/Segmented.tsx";
import { VoiceControl } from "../molecules/VoiceControl.tsx";
import { downloadMarkdown, downloadPackage } from "../../lib/download.ts";

const Markdown = lazy(() => import("react-markdown"));

export function SkillEditor({
  pkg,
  onEdit,
  onSave,
  busy,
  onNotice,
}: {
  pkg: SkillPackage;
  onEdit: (path: string, value: string) => void;
  onSave: () => void;
  busy: boolean;
  onNotice: (text: string) => void;
}) {
  const [path, setPath] = useState("SKILL.md");
  const [view, setView] = useState<"code" | "preview" | "edit">("code");
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [target, setTarget] = useState<Target>(pkg.target);
  const markdownField = useRef<HTMLTextAreaElement>(null);
  const selected = pkg.files[path] === undefined ? "SKILL.md" : path;
  const text = pkg.files[selected];
  function editForDictation() {
    if (view !== "edit") {
      flushSync(() => setView("edit"));
      const field = markdownField.current;
      if (field)
        field.setSelectionRange(field.value.length, field.value.length);
    }
    return markdownField.current;
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotice("Копирование недоступно. Откройте «Редактор» и выделите текст.");
    }
  }
  async function zip() {
    try {
      setDownloading(true);
      await downloadPackage(pkg, target);
      onNotice("ZIP-пакет подготовлен для скачивания.");
    } catch {
      onNotice(
        "Не удалось создать архив. Скачайте SKILL.md и повторите попытку.",
      );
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
          <h2 id="result-heading">
            {pkg.subagentRole ? "Скилл субагента" : "Пакет скилла"}
          </h2>
        </div>
        <Badge tone={pkg.mode === "example" ? "neutral" : "success"}>
          {pkg.mode === "example"
            ? "Пример"
            : pkg.mode === "ai"
              ? "AI + источники"
              : "По источникам"}
        </Badge>
      </div>
      <div className="editor-toolbar">
        <div className="file-picker">
          <FileCode2 size={17} />
          <select
            aria-label="Файл пакета"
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
        <button
          className="icon-button"
          title="Копировать текущий файл"
          aria-label="Копировать текущий файл"
          onClick={copy}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
        </button>
      </div>
      <div className="editor-viewbar">
        <Segmented
          label="Вид документа"
          value={view}
          onChange={setView}
          options={[
            { value: "code", label: "Markdown" },
            { value: "preview", label: "Просмотр" },
            { value: "edit", label: "Редактор" },
          ]}
        />
      </div>
      <div
        className={`editor editor--${busy ? "loading" : view}`}
        key={selected}
      >
        {busy ? (
          <div className="editor-loading" role="status">
            <LoaderCircle className="spin" size={30} />
            <strong>Изучаем источник</strong>
            <p>
              Читаем доступные страницы и собираем пакет.
              <br />
              Это может занять до двух минут.
            </p>
          </div>
        ) : view === "edit" ? (
          <textarea
            ref={markdownField}
            aria-label="Markdown редактор"
            data-dictation
            spellCheck={false}
            value={text}
            onChange={(e) => onEdit(selected, e.target.value)}
          />
        ) : view === "preview" ? (
          <article
            className="markdown-preview"
            tabIndex={0}
            aria-label="Предпросмотр Markdown"
          >
            <Suspense fallback={<p role="status">Загружаем просмотр…</p>}>
              <Markdown
                components={{
                  a: ({ href, children }) =>
                    pkg.files[href || ""] !== undefined ? (
                      <a
                        href={`#file-${href}`}
                        onClick={(event) => {
                          event.preventDefault();
                          setPath(href!);
                        }}
                      >
                        {children}
                      </a>
                    ) : (
                      <a href={href} target="_blank" rel="noreferrer">
                        {children}
                      </a>
                    ),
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
            aria-label="Содержимое Markdown"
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
          <VoiceControl disabled={busy} prepareField={editForDictation} />
        </div>
      </div>
      <div className="editor-status">
        <span>
          <Braces size={14} />
          {Object.keys(pkg.files).length} файлов в пакете
        </span>
        <span>
          {pkg.mode === "example"
            ? "Демонстрационный текст"
            : `${pkg.pages.length} ист. · ${new Intl.NumberFormat("ru").format(text.length)} символов`}
        </span>
      </div>
      {pkg.warnings.length > 0 && (
        <details className="result-warnings">
          <summary>Примечания к источникам ({pkg.warnings.length})</summary>
          <ul>
            {pkg.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      )}
      {pkg.pages.length > 0 && (
        <details className="source-list">
          <summary>Собранные источники ({pkg.pages.length})</summary>
          <ul>
            {pkg.pages.map((page) => (
              <li key={page.url}>
                <a href={page.url} target="_blank" rel="noreferrer">
                  {page.title}
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
                <small>
                  {page.method === "manual" ? "Вставленный текст" : page.url}
                </small>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="export-row">
        <div className="export-format">
          <label htmlFor="export-target">Экспорт для</label>
          <select
            id="export-target"
            value={target}
            onChange={(e) => setTarget(e.target.value as Target)}
          >
            <option value="codex">Codex</option>
            <option value="claude">Claude</option>
            <option value="generic">Других агентов</option>
          </select>
        </div>
        <Button variant="ghost" onClick={onSave} disabled={busy}>
          <Save size={16} />
          Сохранить
        </Button>
      </div>
      <div className="download-row">
        <Button
          onClick={() => downloadMarkdown(pkg.files["SKILL.md"])}
          disabled={busy}
        >
          <FileText size={16} />
          <span>Скачать .md</span>
          <Download size={15} />
        </Button>
        <Button variant="dark" onClick={zip} disabled={busy || downloading}>
          {downloading ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <FolderArchive size={17} />
          )}
          Весь пакет .zip
        </Button>
      </div>
      <p className="export-note">
        <a href="#guide">Как установить скилл и субагента</a>
      </p>
    </section>
  );
}
