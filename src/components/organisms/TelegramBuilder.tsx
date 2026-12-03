import { useId, useRef, useState, type FormEvent } from "react";
import { Download, FileUp, Search, Terminal } from "lucide-react";
import { buildPublicTemplatePackage, publicTemplates } from "../../../shared/public-templates.ts";
import type { SkillPackage } from "../../../shared/types.ts";
import type { Language } from "../../lib/preferences.ts";
import { downloadTelegramBot } from "../../lib/telegram-export.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Notice } from "../molecules/Feedback.tsx";
import "./TelegramBuilder.css";

const copy = {
  en: {
    heading: "Build a Telegram bot",
    intro: "Give your bot a task, add the skills it should use, and download the project.",
    details: "Bot details",
    name: "Bot name",
    namePlaceholder: "Research assistant",
    nameError: "Enter a bot name.",
    purpose: "What should the bot do?",
    purposePlaceholder: "For example, help my team turn interview notes into research findings.",
    purposeError: "Describe what the bot should do.",
    welcome: "Welcome message (optional)",
    welcomeHint: "Sent when someone starts the bot with /start.",
    skills: "Skills",
    selected: (count: number) => `${count} selected`,
    empty: "Choose a template below or add a skill from a file.",
    saved: "Saved skill",
    editor: "Current skill",
    fromFile: "Imported file",
    fromTemplate: "Template",
    savedLink: "Open saved skills",
    chooseFile: "Import Markdown",
    replaceFile: "Replace file",
    reading: "Reading file…",
    fileType: "Choose a Markdown file with the .md extension.",
    fileLarge: "This file exceeds 512 KiB. Choose a smaller Markdown file.",
    fileContent: "Choose a Markdown file with text instructions.",
    fileRead: "Unable to read this file as UTF-8 text. Save it as UTF-8 and try again.",
    browse: "Choose from templates",
    search: "Find a template",
    searchPlaceholder: "Try Kanban or interviews",
    noMatches: "No matching templates. Try a different search.",
    more: "Show more templates",
    allTemplates: "Open template catalog",
    skillsError: "Select at least one skill for the bot.",
    download: "Download bot ZIP",
    downloading: "Building ZIP…",
    downloadError: "Could not create the ZIP. Try downloading it again.",
    downloaded: "Your ZIP download started. Open README.md in the archive for setup instructions.",
    downloadHint: "Includes the bot, selected skills, and setup instructions.",
    setup: "Run your bot",
    unpack: "Unzip the project and open",
    credentials: "Get a token from @BotFather and an OpenAI API key. Add both to",
    credentialsLocal: "on the machine where you’ll run the bot.",
    run: "Follow the README to start the bot on your computer or server. It replies while the process is running.",
  },
  ru: {
    heading: "Соберите Telegram-бота",
    intro: "Опишите задачу бота, добавьте нужные скиллы и скачайте проект.",
    details: "Настройки бота",
    name: "Имя бота",
    namePlaceholder: "Помощник исследователя",
    nameError: "Введите имя бота.",
    purpose: "Что должен делать бот?",
    purposePlaceholder: "Например, помогать команде формулировать выводы по заметкам из интервью.",
    purposeError: "Опишите, что должен делать бот.",
    welcome: "Приветствие (необязательно)",
    welcomeHint: "Бот отправит это сообщение в ответ на команду /start.",
    skills: "Скиллы",
    selected: (count: number) => `Выбрано: ${count}`,
    empty: "Выберите шаблон ниже или добавьте скилл из файла.",
    saved: "Сохранённый скилл",
    editor: "Текущий скилл",
    fromFile: "Импортированный файл",
    fromTemplate: "Шаблон",
    savedLink: "Открыть сохранённые скиллы",
    chooseFile: "Импортировать Markdown",
    replaceFile: "Заменить файл",
    reading: "Читаем файл…",
    fileType: "Выберите файл Markdown с расширением .md.",
    fileLarge: "Файл больше 512 КиБ. Выберите файл Markdown меньшего размера.",
    fileContent: "Выберите файл Markdown с текстом инструкций.",
    fileRead: "Не удалось прочитать файл как текст UTF-8. Сохраните его в UTF-8 и попробуйте ещё раз.",
    browse: "Выбрать из шаблонов",
    search: "Найти шаблон",
    searchPlaceholder: "Например, Канбан или интервью",
    noMatches: "Шаблоны не найдены. Попробуйте другой запрос.",
    more: "Показать ещё шаблоны",
    allTemplates: "Открыть каталог шаблонов",
    skillsError: "Выберите хотя бы один скилл для бота.",
    download: "Скачать ZIP с ботом",
    downloading: "Собираем ZIP…",
    downloadError: "Не удалось собрать ZIP. Попробуйте скачать его ещё раз.",
    downloaded: "Началась загрузка ZIP. Откройте README.md из архива с инструкцией по запуску.",
    downloadHint: "В архиве будут бот, выбранные скиллы и инструкция по запуску.",
    setup: "Как запустить бота",
    unpack: "Распакуйте проект и откройте",
    credentials: "Получите токен у @BotFather и ключ OpenAI API. Добавьте их в файл",
    credentialsLocal: "на устройстве, где запустите бота.",
    run: "Запустите бота на компьютере или сервере по инструкции в README. Бот отвечает, пока работает процесс.",
  },
};

const pageSize = 8;
const maxFileBytes = 512 * 1024;
const starters = [
  "kanban-flow-design",
  "jobs-to-be-done-discovery",
  "ux-laws-review",
  "smart-goal-writing",
];
const orderedTemplates = [
  ...starters.flatMap((slug) => publicTemplates.filter((item) => item.slug === slug)),
  ...publicTemplates.filter((item) => !starters.includes(item.slug)),
];

export function TelegramBuilder({ library, current, libraryHref, templatesHref, language }: {
  library: SkillPackage[];
  current?: SkillPackage;
  libraryHref: string;
  templatesHref: string;
  language: Language;
}) {
  const t = copy[language];
  const heading = useId();
  const setup = useId();
  const skillsHeading = useId();
  const skillsError = useId();
  const fileError = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const purposeInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const templatesSummary = useRef<HTMLElement>(null);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [welcome, setWelcome] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [download, setDownload] = useState<"idle" | "busy" | "success" | "error">("idle");
  const [imported, setImported] = useState<SkillPackage>();
  const [importState, setImportState] = useState<"idle" | "reading" | "fileType" | "fileLarge" | "fileContent" | "fileRead">("idle");
  const [selected, setSelected] = useState(() => new Set<string>(current?.files?.["SKILL.md"]?.trim() ? [current.id] : []));
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);

  const available = new Map<string, SkillPackage>();
  for (const skill of [current, ...library, imported]) {
    if (skill?.files?.["SKILL.md"]?.trim() && !available.has(skill.id)) available.set(skill.id, skill);
  }
  const chosen = [...available.values()].filter(({ id }) => selected.has(id));
  const chosenTemplates = publicTemplates.filter((template) => selectedTemplates.includes(template.slug));
  const count = chosen.length + chosenTemplates.length;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = orderedTemplates.filter(({ title, slug, description, categories }) => {
    const terms = `${title} ${slug.replaceAll("-", " ")} ${description} ${categories.join(" ")}`.toLowerCase();
    return words.every((word) => terms.includes(word));
  });
  const missingSkill = submitted && count === 0;
  const importError = importState !== "idle" && importState !== "reading" ? t[importState] : undefined;
  const busy = download === "busy" || importState === "reading";

  function markChanged() {
    setDownload((state) => state === "busy" ? state : "idle");
  }

  function toggleSkill(id: string, checked: boolean) {
    setSelected((currentSelection) => {
      const next = new Set(currentSelection);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    markChanged();
  }

  function toggleTemplate(slug: string, checked: boolean) {
    setSelectedTemplates((currentSelection) => checked
      ? [...currentSelection, slug]
      : currentSelection.filter((item) => item !== slug));
    markChanged();
  }

  async function addFile(file: File) {
    if (!/\.md$/i.test(file.name)) {
      setImportState("fileType");
      return;
    }
    if (file.size > maxFileBytes) {
      setImportState("fileLarge");
      return;
    }
    setImportState("reading");
    try {
      const markdown = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (!markdown.trim() || /\u0000/.test(markdown)) {
        setImportState("fileContent");
        return;
      }
      const id = imported?.id ?? `telegram-file-${crypto.randomUUID()}`;
      const title = /^(?: {0,3}#\s+)(.+)$/m.exec(markdown)?.[1].trim() || file.name;
      setImported({
        id,
        slug: file.name.slice(0, -3).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "imported-skill",
        title,
        url: "",
        createdAt: new Date().toISOString(),
        target: "generic",
        mode: "structured",
        sourceNote: file.name,
        pages: [],
        warnings: [],
        includeAgents: false,
        files: { "SKILL.md": markdown },
      });
      toggleSkill(id, true);
      setImportState("idle");
    } catch {
      setImportState("fileRead");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (!name.trim() || !purpose.trim() || count === 0) {
      setDownload("idle");
      const invalid = !name.trim() ? nameInput : !purpose.trim() ? purposeInput : templatesSummary;
      requestAnimationFrame(() => invalid.current?.focus());
      return;
    }

    setDownload("busy");
    try {
      const catalogUrl = new URL(templatesHref, document.baseURI);
      const templates = chosenTemplates.map((item) =>
        buildPublicTemplatePackage(item, new URL(`${item.slug}/`, catalogUrl).href));
      await downloadTelegramBot({ name, purpose, welcome, language, skills: [...chosen, ...templates] });
      setDownload("success");
    } catch {
      setDownload("error");
    }
  }

  return (
    <section className="telegram-builder" aria-labelledby={heading}>
      <header className="telegram-builder__heading">
        <h1 id={heading}>{t.heading}</h1>
        <p className="muted">{t.intro}</p>
      </header>
      <div className="telegram-builder__layout">
        <form className="telegram-builder__form ym-disable-submit" noValidate onSubmit={submit}>
          <section className="telegram-builder__panel">
            <h2>{t.details}</h2>
            <Field label={t.name} error={submitted && !name.trim() ? t.nameError : undefined}>
              {(id, description) => (
                <input ref={nameInput} id={id} className="ym-disable-keys" type="text" required maxLength={64}
                  value={name} placeholder={t.namePlaceholder} aria-describedby={description}
                  aria-invalid={submitted && !name.trim() || undefined}
                  onChange={(event) => { setName(event.target.value); markChanged(); }} />
              )}
            </Field>
            <Field label={t.purpose} error={submitted && !purpose.trim() ? t.purposeError : undefined}>
              {(id, description) => (
                <textarea ref={purposeInput} id={id} className="ym-disable-keys" required maxLength={2400} rows={3}
                  value={purpose} placeholder={t.purposePlaceholder} aria-describedby={description}
                  aria-invalid={submitted && !purpose.trim() || undefined}
                  onChange={(event) => { setPurpose(event.target.value); markChanged(); }} />
              )}
            </Field>
            <Field label={t.welcome} hint={t.welcomeHint}>
              {(id, description) => (
                <textarea id={id} className="ym-disable-keys" maxLength={400} rows={2}
                  value={welcome} aria-describedby={description}
                  onChange={(event) => { setWelcome(event.target.value); markChanged(); }} />
              )}
            </Field>
          </section>

          <section className="telegram-builder__panel telegram-builder__skills" aria-labelledby={skillsHeading}>
            <div className="telegram-builder__skills-heading">
              <h2 id={skillsHeading}>{t.skills}</h2>
              <p className="telegram-builder__count muted" role="status">{t.selected(count)}</p>
            </div>
            {available.size === 0 && chosenTemplates.length === 0 && <p className="muted">{t.empty}</p>}
            {(available.size > 0 || chosenTemplates.length > 0) && (
              <ul className="telegram-builder__choices ym-hide-content">
                {[...available.values()].map((skill) => (
                  <li key={skill.id}>
                    <label className="telegram-builder__choice">
                      <input type="checkbox" className="ym-disable-keys" checked={selected.has(skill.id)}
                        onChange={(event) => toggleSkill(skill.id, event.target.checked)} />
                      <span>{skill.title}<small>{skill.id === imported?.id ? `${t.fromFile} · ${skill.sourceNote}` : skill.id === current?.id ? t.editor : t.saved}</small></span>
                    </label>
                  </li>
                ))}
                {chosenTemplates.map((template) => (
                  <li key={template.slug}>
                    <label className="telegram-builder__choice">
                      <input type="checkbox" className="ym-disable-keys" checked onChange={() => {
                        toggleTemplate(template.slug, false);
                        templatesSummary.current?.focus();
                      }} />
                      <span>{template.title}<small>{t.fromTemplate}</small></span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {missingSkill && <Notice tone="error" id={skillsError}>{t.skillsError}</Notice>}
            <details className="telegram-builder__templates">
              <summary ref={templatesSummary} aria-describedby={missingSkill ? skillsError : undefined}>{t.browse}</summary>
              <Field label={t.search}>
                {(id) => (
                  <div className="input-icon">
                    <Search size={16} aria-hidden="true" />
                    <input id={id} className="ym-disable-keys" type="search" value={query} placeholder={t.searchPlaceholder}
                      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                      onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }} />
                  </div>
                )}
              </Field>
              {results.length ? (
                <ul className="telegram-builder__choices ym-hide-content">
                  {results.slice(0, limit).map(({ slug, title }) => (
                    <li key={slug}>
                      <label className="telegram-builder__choice">
                        <input type="checkbox" className="ym-disable-keys" checked={selectedTemplates.includes(slug)}
                          onChange={(event) => toggleTemplate(slug, event.target.checked)} />
                        <span>{title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted" role="status">{t.noMatches}</p>}
              <div className="telegram-builder__actions">
                {results.length > limit && <Button type="button" variant="secondary" onClick={() => setLimit(limit + pageSize)}>{t.more}</Button>}
                <a href={templatesHref}>{t.allTemplates}</a>
              </div>
            </details>
            <div className="telegram-builder__actions">
              <input ref={fileInput} type="file" accept=".md,text/markdown" className="ym-disable-keys" hidden onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void addFile(file);
              }} />
              <Button type="button" variant="secondary" disabled={busy} aria-describedby={importError ? fileError : undefined}
                onClick={() => fileInput.current?.click()}>
                <FileUp size={16} aria-hidden="true" />{imported ? t.replaceFile : t.chooseFile}
              </Button>
              <a href={libraryHref}>{t.savedLink}</a>
            </div>
            {importState === "reading" && <p className="muted" role="status">{t.reading}</p>}
            {importError && <Notice tone="error" role="alert" id={fileError}>{importError}</Notice>}
          </section>

          <div className="telegram-builder__download">
            <Button type="submit" variant="primary" disabled={busy}>
              <Download size={17} aria-hidden="true" />{download === "busy" ? t.downloading : t.download}
            </Button>
            <p className="muted">{t.downloadHint}</p>
            {download === "success" && <Notice tone="success" role="status">{t.downloaded}</Notice>}
            {download === "error" && <Notice tone="error" role="alert">{t.downloadError}</Notice>}
          </div>
        </form>

        <aside className="telegram-builder__setup" aria-labelledby={setup}>
          <h2 id={setup}><Terminal size={18} aria-hidden="true" />{t.setup}</h2>
          <ol>
            <li>{t.unpack} <code>README.md</code>.</li>
            <li>{t.credentials} <code>.env</code> {t.credentialsLocal}</li>
            <li>{t.run}</li>
          </ol>
        </aside>
      </div>
    </section>
  );
}
