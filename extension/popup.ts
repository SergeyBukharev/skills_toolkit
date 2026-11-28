import type { SkillPackage, Target } from "../shared/types.ts";
import { downloadMarkdown, downloadPackage } from "../src/lib/download.ts";
import { inspectActiveTab, type TabSource } from "./capture.ts";
import { buildTabSkill } from "./skill.ts";
import "./popup.css";

const strings = {
  en: {
    title: "Skill from this tab", intro: "Turn a page into instructions for your agent.",
    source: "Source", analyze: "Analyze page", analyzing: "Analyzing page…",
    includeSource: "Include page address", editSource: "Review or paste source text",
    sourceText: "Source text", sourcePlaceholder: "Paste the parts you want the agent to use.",
    presets: "Start from a template", research: "Research", review: "UX review", manual: "How-to",
    skillName: "Skill name (optional)", skillPlaceholder: "For example, Navigation review",
    agent: "Agent", generic: "Universal", task: "What should the agent do?",
    taskPlaceholder: "For example, check the navigation against the guide.",
    generate: "Create skill", result: "Your skill", preview: "Preview SKILL.md",
    downloadMarkdown: "Download Markdown", downloadZip: "Download ZIP", archiving: "Preparing ZIP…",
    local: "Tab text is processed on this device.", privacy: "Privacy", appearance: "Appearance",
    light: "Light", dark: "Dark", system: "System", switchLanguage: "Переключить на русский",
    unavailable: "This tab can’t be read. Open a website or paste the text you want to use.",
    empty: "The tab has no readable text. Paste the parts you want to use.",
    read: "Page text is ready to review.", short: "Add at least 80 characters of source text.",
    created: "Skill ready to download.", failed: "Couldn’t prepare the ZIP. Try again.",
    fallbackTitle: "Skill from text", unknownPage: "Current page",
  },
  ru: {
    title: "Скилл из вкладки", intro: "Соберите из страницы инструкции для агента.",
    source: "Источник", analyze: "Анализировать страницу", analyzing: "Анализируем страницу…",
    includeSource: "Добавить адрес страницы", editSource: "Проверить или вставить текст",
    sourceText: "Текст источника", sourcePlaceholder: "Вставьте фрагменты, которые нужны агенту.",
    presets: "Шаблоны задач", research: "Исследование", review: "UX-ревью", manual: "Инструкция",
    skillName: "Название скилла (необязательно)", skillPlaceholder: "Например, проверка навигации",
    agent: "Агент", generic: "Универсальный", task: "Что должен делать агент?",
    taskPlaceholder: "Например, проверить навигацию по правилам из руководства.",
    generate: "Создать скилл", result: "Ваш скилл", preview: "Предпросмотр SKILL.md",
    downloadMarkdown: "Скачать Markdown", downloadZip: "Скачать ZIP", archiving: "Готовим ZIP…",
    local: "Текст вкладки обрабатывается на устройстве.", privacy: "Конфиденциальность", appearance: "Оформление",
    light: "Светлая", dark: "Тёмная", system: "Системная", switchLanguage: "Switch to English",
    unavailable: "Эту вкладку прочитать нельзя. Откройте сайт или вставьте нужный текст.",
    empty: "Во вкладке нет доступного текста. Вставьте нужные фрагменты вручную.",
    read: "Текст страницы готов к проверке.", short: "Добавьте хотя бы 80 символов исходного текста.",
    created: "Скилл готов к скачиванию.", failed: "Не удалось подготовить ZIP. Попробуйте снова.",
    fallbackTitle: "Скилл из текста", unknownPage: "Текущая страница",
  },
} as const;

const presets = {
  research: {
    en: "Identify the main claims in the source, verify what supports them, and list questions that need further research.",
    ru: "Выдели основные утверждения источника, проверь чем они подтверждаются и перечисли вопросы для дальнейшего исследования.",
  },
  review: {
    en: "Review this interface for clarity, navigation, and accessibility. Tie each finding to the source and propose a fix.",
    ru: "Проверь понятность, навигацию и доступность интерфейса. Свяжи каждое замечание с источником и предложи исправление.",
  },
  manual: {
    en: "Turn the source into a repeatable workflow with prerequisites, concrete steps, and a final verification checklist.",
    ru: "Составь по материалу инструкцию для повторяемой задачи. Укажи исходные условия, конкретные шаги и проверку результата.",
  },
} as const;

type Locale = keyof typeof strings;
type CopyKey = keyof (typeof strings)["en"];
type Preset = keyof typeof presets;
const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const name = element<HTMLInputElement>("skill-name");
const target = element<HTMLSelectElement>("target");
const focus = element<HTMLTextAreaElement>("focus");
const sourceText = element<HTMLTextAreaElement>("source-text");
const sourceDetails = element<HTMLDetailsElement>("source-details");
const includeSource = element<HTMLInputElement>("include-source");
const captureSummary = element("capture-summary");
const capturedTitle = element("captured-title");
const capturedAddress = element("captured-address");
const status = element("status");
const result = element("result");
const resultHeading = element("result-heading");
const preview = element<HTMLTextAreaElement>("preview");
const analyze = element<HTMLButtonElement>("analyze");
const analyzeLabel = element("analyze-label");
const archive = element<HTMLButtonElement>("archive");
const language = element<HTMLButtonElement>("language");
const theme = element<HTMLSelectElement>("theme");
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-preset]"));

element<HTMLImageElement>("mark").src = "./icons/icon-32.png";
let locale: Locale = navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
let source: TabSource | undefined;
let selection: Preset | undefined;
let generated: SkillPackage | undefined;
let message: CopyKey | undefined;

const t = (key: CopyKey) => strings[locale][key];
function notify(key?: CopyKey, error = false) {
  message = key;
  status.textContent = key ? t(key) : "";
  status.dataset.tone = error ? "error" : "info";
}

function showSource() {
  captureSummary.hidden = !source;
  capturedTitle.textContent = source ? source.title || t("unknownPage") : "";
  capturedAddress.textContent = source?.url ?? "";
}

function translate() {
  document.documentElement.lang = locale;
  for (const node of document.querySelectorAll<HTMLElement>("[data-copy]")) {
    node.textContent = t(node.dataset.copy as CopyKey);
  }
  for (const node of document.querySelectorAll<HTMLElement>("[data-label]")) {
    node.setAttribute("aria-label", t(node.dataset.label as CopyKey));
  }
  for (const node of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-placeholder]")) {
    node.placeholder = t(node.dataset.placeholder as CopyKey);
  }
  language.textContent = locale === "ru" ? "EN" : "RU";
  language.setAttribute("aria-label", t("switchLanguage"));
  language.title = t("switchLanguage");
  if (selection) focus.value = presets[selection][locale];
  analyzeLabel.textContent = t(analyze.disabled ? "analyzing" : "analyze");
  archive.textContent = t(archive.disabled ? "archiving" : "downloadZip");
  if (message) status.textContent = t(message);
  showSource();
}

function invalidateResult() {
  if (!generated) return;
  generated = undefined;
  result.hidden = true;
  preview.value = "";
  notify();
}

function selectTemplate(next: Preset | undefined) {
  selection = next;
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.preset === selection));
}

language.addEventListener("click", () => {
  locale = locale === "ru" ? "en" : "ru";
  invalidateResult();
  translate();
});
theme.addEventListener("change", () => { document.documentElement.dataset.theme = theme.value; });
translate();

for (const button of buttons) {
  button.addEventListener("click", () => {
    const preset = button.dataset.preset as Preset;
    selectTemplate(preset);
    focus.value = presets[preset][locale];
    invalidateResult();
  });
}

focus.addEventListener("input", () => {
  selectTemplate(undefined);
  invalidateResult();
});
sourceText.addEventListener("input", () => {
  sourceText.removeAttribute("aria-invalid");
  if (message === "short") notify();
  invalidateResult();
});
name.addEventListener("input", invalidateResult);
target.addEventListener("change", invalidateResult);
includeSource.addEventListener("change", invalidateResult);

analyze.addEventListener("click", async () => {
  analyze.disabled = true;
  analyzeLabel.textContent = t("analyzing");
  notify();
  const capture = await inspectActiveTab();
  analyze.disabled = false;
  analyzeLabel.textContent = t("analyze");
  if (capture.state !== "ready") {
    notify(capture.state, true);
    sourceDetails.open = true;
    return;
  }
  invalidateResult();
  source = capture.source;
  sourceText.value = capture.source.text;
  sourceText.removeAttribute("aria-invalid");
  includeSource.checked = true;
  showSource();
  notify("read");
});

element<HTMLFormElement>("builder").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = sourceText.value.trim();
  if (text.length < 80) {
    sourceText.setAttribute("aria-invalid", "true");
    sourceDetails.open = true;
    notify("short", true);
    sourceText.focus();
    return;
  }
  generated = buildTabSkill({
    source,
    text,
    includeSource: includeSource.checked,
    title: name.value,
    focus: focus.value,
    target: target.value as Target,
    fallbackTitle: t("fallbackTitle"),
  });
  preview.value = generated.files["SKILL.md"];
  result.hidden = false;
  resultHeading.focus();
  notify("created");
});

element("markdown").addEventListener("click", () => {
  if (generated) downloadMarkdown(generated.files["SKILL.md"]);
});

archive.addEventListener("click", async () => {
  if (!generated) return;
  archive.disabled = true;
  archive.textContent = t("archiving");
  try {
    await downloadPackage(generated, generated.target);
  } catch {
    notify("failed", true);
  } finally {
    archive.disabled = false;
    archive.textContent = t("downloadZip");
  }
});
