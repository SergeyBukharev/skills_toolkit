import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Globe, LoaderCircle, Plus, ScanLine } from "lucide-react";
import type { GenerateInput, Target } from "../../../shared/types.ts";
import { validateUrl } from "../../../shared/source-url.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Notice } from "../molecules/Feedback.tsx";
import { Segmented } from "../molecules/Segmented.tsx";
import { DepthSelector } from "../molecules/DepthSelector.tsx";
import { DesignStarters } from "../molecules/DesignStarters.tsx";
import { isStaticSite } from "../../lib/generate.ts";
import { englishGenerationError } from "../../lib/generation-feedback.ts";
import "./SourceForm.css";

const messages = {
  ru: {
    heading: "Источник и задача",
    skillType: "Тип скилла",
    agent: "Для агента",
    subagent: "Для субагента",
    role: "Роль субагента",
    researcher: "Исследователь",
    reviewer: "Ревьюер",
    task: "Задача субагента (необязательно)",
    taskPlaceholder: "Например, сверить правила навигации с экранами",
    taskTooLong: "Сократите задачу субагента до 1 500 символов.",
    url: "Ссылка на страницу",
    urlMissing: "Укажите ссылку на страницу.",
    urlInvalid: "Укажите публичный адрес страницы, например https://example.com.",
    tryExample: "Попробовать пример Drams",
    exampleTopic: "Принципы хорошего дизайна",
    exampleFocus: "Применение принципов Дитера Рамса к интерфейсам: понятность, полезность, визуальная сдержанность.",
    exampleText: "Заметки к Drams. В карточках показаны кнопки, переключатели, ползунки и регуляторы в духе приборов Дитера Рамса. По положению и форме элемента должно быть ясно, как им пользоваться. Оранжевый отмечает действие или текущую позицию. Подписи остаются видимыми, даже когда компонент неактивен. При проверке интерфейса сопоставьте каждую деталь с задачей пользователя и проверьте управление без мыши.",
    topic: "Название скилла",
    topicHint: "Если оставить пустым, возьмём заголовок страницы.",
    topicPlaceholder: "Например, дизайн интерфейсов",
    focus: "Что изучить",
    focusHint: "Укажите, какие сведения собрать и как их применить.",
    focusPlaceholder: "Например, как устроена навигация",
    designStarters: "Шаблоны для дизайнеров",
    sourceMode: "Откуда взять материал",
    useUrl: "По ссылке",
    useText: "Вставить текст",
    sourceText: "Текст страницы",
    sourceTextHint: "Не меньше 80 символов. Ссылка сохранится как источник.",
    sourceTextErrorHint: "Ссылка сохранится как источник.",
    sourceTextPlaceholder: "Скопируйте сюда нужный фрагмент страницы",
    sourceTextMissing: "Вставьте текст страницы.",
    sourceTextTooShort: "Вставьте не меньше 80 символов исходного текста.",
    sourceTextTooLong: "Сократите исходный текст до 50 000 символов.",
    sourceFallback: "Если страница не читается по ссылке, вставьте её текст.",
    settings: "Настройки сборки",
    generic: "Универсальный",
    target: "Формат пакета",
    others: "Другие",
    includeAgents: "Добавить субагентов",
    agentNames: "Исследователь и ревьюер",
    generating: "Читаем и собираем…",
    createSkill: "Создать скилл",
    createSubagent: "Создать скилл субагента",
    cancel: "Отменить ожидание",
    ai: "AI-доработка подключена",
  },
  en: {
    heading: "Source and task",
    skillType: "Skill type",
    agent: "For an agent",
    subagent: "For a subagent",
    role: "Subagent role",
    researcher: "Researcher",
    reviewer: "Reviewer",
    task: "Subagent task (optional)",
    taskPlaceholder: "For example, check navigation rules against the screens",
    taskTooLong: "Shorten the subagent task to 1,500 characters.",
    url: "Page URL",
    urlMissing: "Enter the page URL.",
    urlInvalid: "Enter a public HTTP or HTTPS address, such as https://example.com.",
    tryExample: "Try the Drams example",
    exampleTopic: "Principles of good design",
    exampleFocus: "Apply Dieter Rams’s principles to interfaces, with an emphasis on clarity, usefulness, and restraint.",
    exampleText: "Notes on Drams. The cards show buttons, switches, sliders, and dials inspired by Dieter Rams’s appliances. The position and shape of each control suggest how to use it. Orange marks an action or the current position. Labels remain visible when a control is inactive. When reviewing an interface, connect every detail to a user task and check that the controls work without a mouse.",
    topic: "Skill name",
    topicHint: "Leave blank to use the page title.",
    topicPlaceholder: "For example, interface design",
    focus: "What to research",
    focusHint: "Say what to gather and how it should be used.",
    focusPlaceholder: "For example, how the navigation works",
    designStarters: "Design templates",
    sourceMode: "Source material",
    useUrl: "Read the URL",
    useText: "Paste text",
    sourceText: "Page text",
    sourceTextHint: "At least 80 characters. The URL will be kept as a source.",
    sourceTextErrorHint: "The URL will be kept as a source.",
    sourceTextPlaceholder: "Paste the relevant section of the page",
    sourceTextMissing: "Paste the page text.",
    sourceTextTooShort: "Paste at least 80 characters of source text.",
    sourceTextTooLong: "Shorten the source text to 50,000 characters.",
    sourceFallback: "If the page can’t be read from the URL, paste its text.",
    settings: "Build settings",
    generic: "Universal",
    target: "Package format",
    others: "Other",
    includeAgents: "Include subagents",
    agentNames: "Researcher and reviewer",
    generating: "Reading and building…",
    createSkill: "Create skill",
    createSubagent: "Create subagent skill",
    cancel: "Cancel",
    ai: "AI refinement is enabled",
  },
};

type ValidationField = "subagentTask" | "url" | "manualText";
type ValidationIssue =
  | "taskTooLong"
  | "urlMissing"
  | "urlInvalid"
  | "sourceTextMissing"
  | "sourceTextTooShort"
  | "sourceTextTooLong";
type ValidationErrors = Partial<Record<ValidationField, ValidationIssue>>;

function validateField(
  name: ValidationField,
  field: HTMLInputElement | HTMLTextAreaElement,
): ValidationIssue | undefined {
  const value = field.value.trim();
  if (name === "url") {
    if (!value) return "urlMissing";
    if (field.validity.typeMismatch || value.length > 2048) return "urlInvalid";
    try {
      validateUrl(value);
    } catch {
      return "urlInvalid";
    }
  } else if (name === "manualText") {
    if (!value) return "sourceTextMissing";
    if (value.length < 80) return "sourceTextTooShort";
    if (value.length > 50_000) return "sourceTextTooLong";
  } else if (value.length > 1500) {
    return "taskTooLong";
  }
}

export function SourceForm({
  busy,
  onGenerate,
  onCancel,
  error,
  mode,
  language = "ru",
}: {
  busy: boolean;
  onGenerate: (input: GenerateInput) => void;
  onCancel: () => void;
  error: string;
  mode: string;
  language?: "ru" | "en";
}) {
  const t = messages[language];
  const [url, setUrl] = useState("");
  const [topic, setTopic] = useState("");
  const [focus, setFocus] = useState("");
  const [depth, setDepth] = useState<1 | 3 | 6>(3);
  const [target, setTarget] = useState<Target>("codex");
  const [agents, setAgents] = useState(true);
  const [sourceMode, setSourceMode] = useState<"url" | "text">("url");
  const [manualText, setManualText] = useState("");
  const [purpose, setPurpose] = useState<"skill" | "subagent">("skill");
  const [subagentRole, setSubagentRole] = useState<"researcher" | "reviewer">(
    "researcher",
  );
  const [subagentTask, setSubagentTask] = useState("");
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});

  function validateOnChange(
    name: ValidationField,
    field: HTMLInputElement | HTMLTextAreaElement,
  ) {
    if (validationErrors[name]) {
      const issue = validateField(name, field);
      setValidationErrors((current) => ({ ...current, [name]: issue }));
    }
  }

  function fieldError(name: ValidationField) {
    const issue = validationErrors[name];
    return issue ? t[issue] : undefined;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const errors: ValidationErrors = {};
    let firstInvalid: HTMLInputElement | HTMLTextAreaElement | undefined;

    for (const name of ["subagentTask", "url", "manualText"] as const) {
      const field = event.currentTarget.elements.namedItem(name);
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement))
        continue;
      const issue = validateField(name, field);
      if (issue) {
        errors[name] = issue;
        firstInvalid ??= field;
      }
    }

    if (firstInvalid) {
      flushSync(() => setValidationErrors(errors));
      firstInvalid.focus();
      return;
    }
    setValidationErrors({});
    onGenerate({
      url,
      topic,
      focus,
      depth,
      target,
      includeAgents: purpose === "skill" && agents,
      ...(purpose === "subagent" ? { subagentRole, subagentTask } : {}),
      ...(sourceMode === "text" ? { manualText } : {}),
    });
  }

  function useExample() {
    setUrl("https://drams.framer.website/");
    setTopic(t.exampleTopic);
    setFocus(t.exampleFocus);
    setValidationErrors((current) => ({ ...current, url: undefined }));
    if (isStaticSite) {
      setSourceMode("text");
      setManualText(t.exampleText);
      setValidationErrors((current) => ({ ...current, manualText: undefined }));
    }
  }
  return (
    <section className="source-panel" aria-labelledby="source-heading">
      <h2 id="source-heading">{t.heading}</h2>
      <form noValidate onSubmit={submit}>
        <fieldset disabled={busy} className="form-fields">
          <Segmented
            label={t.skillType}
            value={purpose}
            onChange={setPurpose}
            options={[
              { value: "skill", label: t.agent },
              { value: "subagent", label: t.subagent },
            ]}
          />
          {purpose === "subagent" && (
            <div className="subagent-options">
              <Field label={t.role}>
                {(id) => (
                  <select
                    id={id}
                    value={subagentRole}
                    onChange={(event) =>
                      setSubagentRole(
                        event.target.value === "reviewer"
                          ? "reviewer"
                          : "researcher",
                      )
                    }
                  >
                    <option value="researcher">{t.researcher}</option>
                    <option value="reviewer">{t.reviewer}</option>
                  </select>
                )}
              </Field>
              <Field label={t.task} error={fieldError("subagentTask")}>
                {(id, descriptionId) => (
                  <textarea
                    id={id}
                    name="subagentTask"
                    aria-invalid={Boolean(validationErrors.subagentTask) || undefined}
                    aria-describedby={descriptionId}
                    data-dictation
                    rows={2}
                    maxLength={1500}
                    value={subagentTask}
                    onChange={(event) => {
                      setSubagentTask(event.target.value);
                      validateOnChange("subagentTask", event.target);
                    }}
                    placeholder={t.taskPlaceholder}
                  />
                )}
              </Field>
            </div>
          )}
          <Field label={t.url} error={fieldError("url")}>
            {(id, descriptionId) => (
              <div className="input-icon">
                <Globe size={17} aria-hidden="true" />
                <input
                  id={id}
                  name="url"
                  type="url"
                  placeholder="https://example.com/guide"
                  required
                  aria-invalid={Boolean(validationErrors.url) || undefined}
                  aria-describedby={descriptionId}
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value);
                    validateOnChange("url", event.target);
                  }}
                  autoComplete="url"
                  maxLength={2048}
                />
              </div>
            )}
          </Field>
          <button className="example-link" type="button" onClick={useExample}>
            <Plus size={14} />
            {t.tryExample}
          </button>
          <Field
            label={t.topic}
            hint={t.topicHint}
          >
            {(id, hintId) => (
              <input
                id={id}
                aria-describedby={hintId}
                name="topic"
                data-dictation
                placeholder={t.topicPlaceholder}
                maxLength={120}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            )}
          </Field>
          <Field
            label={t.focus}
            hint={t.focusHint}
          >
            {(id, hintId) => (
              <textarea
                id={id}
                aria-describedby={hintId}
                name="focus"
                data-dictation="default"
                rows={3}
                placeholder={t.focusPlaceholder}
                maxLength={1500}
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
              />
            )}
          </Field>
          <details className="form-disclosure">
            <summary>{t.designStarters}</summary>
            <DesignStarters focus={focus} onChoose={setFocus} language={language} />
          </details>
          <div className="manual-source">
            <Segmented
              label={t.sourceMode}
              value={sourceMode}
              onChange={setSourceMode}
              options={[
                { value: "url", label: t.useUrl },
                { value: "text", label: t.useText },
              ]}
            />
            {sourceMode === "text" && (
              <Field
                label={t.sourceText}
                hint={validationErrors.manualText ? t.sourceTextErrorHint : t.sourceTextHint}
                error={fieldError("manualText")}
              >
                {(id, descriptionId) => (
                  <textarea
                    id={id}
                    name="manualText"
                    aria-describedby={descriptionId}
                    aria-invalid={Boolean(validationErrors.manualText) || undefined}
                    data-dictation
                    rows={5}
                    required
                    minLength={80}
                    maxLength={50000}
                    value={manualText}
                    onChange={(event) => {
                      setManualText(event.target.value);
                      validateOnChange("manualText", event.target);
                    }}
                    placeholder={t.sourceTextPlaceholder}
                  />
                )}
              </Field>
            )}
            {isStaticSite && sourceMode === "url" && (
              <p>{t.sourceFallback}</p>
            )}
          </div>
          <details className="form-disclosure">
            <summary>
              {t.settings}{" "}
              <span>
                {target === "claude"
                  ? "Claude"
                  : target === "codex"
                    ? "Codex"
                    : t.generic}
              </span>
            </summary>
            <div className="form-row-label">{t.target}</div>
            <Segmented<Target>
              label={t.target}
              value={target}
              onChange={setTarget}
              options={[
                { value: "codex", label: "Codex" },
                { value: "claude", label: "Claude" },
                { value: "generic", label: t.others },
              ]}
            />
            {sourceMode === "url" && (
              <DepthSelector value={depth} onChange={setDepth} language={language} />
            )}
            {purpose === "skill" && (
              <label className="switch-row">
                <span>
                  <strong>{t.includeAgents}</strong>
                  <small>{t.agentNames}</small>
                </span>
                <input
                  type="checkbox"
                  checked={agents}
                  onChange={(event) => setAgents(event.target.checked)}
                />
                <span className="switch" aria-hidden="true" />
              </label>
            )}
          </details>
        </fieldset>
        {error && (
          <Notice tone="error" role="alert" className="source-panel__error">
            {language === "en" ? englishGenerationError(error) : error}
          </Notice>
        )}
        <Button
          type="submit"
          variant="primary"
          className="generate-button"
          disabled={busy}
        >
          {busy ? (
            <LoaderCircle size={18} className="spin" aria-hidden="true" />
          ) : (
            <ScanLine size={18} aria-hidden="true" />
          )}{" "}
          {busy
            ? t.generating
            : purpose === "subagent"
              ? t.createSubagent
              : t.createSkill}
        </Button>
        {busy ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            className="cancel-button"
          >
            {t.cancel}
          </Button>
        ) : (
          mode === "ai" && (
            <p className="form-footnote">{t.ai}</p>
          )
        )}
      </form>
    </section>
  );
}
