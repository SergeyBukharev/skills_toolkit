import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Globe, LoaderCircle, Plus, ScanLine } from "lucide-react";
import type { GenerateInput, SubagentRole, Target } from "../../../shared/types.ts";
import { validateUrl } from "../../../shared/source-url.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Notice } from "../molecules/Feedback.tsx";
import { Segmented } from "../molecules/Segmented.tsx";
import { SelectMenu } from "../molecules/SelectMenu.tsx";
import { DepthSelector } from "../molecules/DepthSelector.tsx";
import { DesignStarters } from "../molecules/DesignStarters.tsx";
import { isStaticSite } from "../../lib/generate.ts";
import { englishGenerationError } from "../../lib/generation-feedback.ts";
import "./SourceForm.css";

const messages = {
  ru: {
    heading: "Материалы и задача",
    skillType: "Кому нужны инструкции",
    agent: "Основному агенту",
    subagent: "Субагенту",
    role: "Роль субагента",
    researcher: "Исследователь",
    reviewer: "Ревьюер",
    task: "Задача субагента (необязательно)",
    taskPlaceholder: "Например, сверить правила навигации с экранами",
    taskTooLong: "Сократите задачу субагента до 1 500 символов.",
    url: "Ссылка на страницу",
    optionalUrl: "Ссылка на источник (если есть)",
    urlMissing: "Укажите ссылку на страницу.",
    urlInvalid: "Укажите публичный адрес страницы, например https://example.com.",
    tryExample: "Заполнить примером Drams",
    exampleTopic: "Принципы хорошего дизайна",
    exampleFocus: "Применение принципов Дитера Рамса к интерфейсам: понятность, полезность, визуальная сдержанность.",
    exampleText: "Заметки к Drams. В карточках показаны кнопки, переключатели, ползунки и регуляторы в духе приборов Дитера Рамса. По положению и форме элемента должно быть ясно, как им пользоваться. Оранжевый отмечает действие или текущую позицию. Подписи остаются видимыми, даже когда компонент неактивен. При проверке интерфейса сопоставьте каждую деталь с задачей пользователя и проверьте управление без мыши.",
    topic: "Название скилла (необязательно)",
    topicPlaceholder: "Например, проверка навигации",
    focus: "Что должен делать агент",
    focusPlaceholder: "Например, проверять навигацию по правилам из памятки",
    designStarters: "Шаблоны для дизайнеров",
    sourceMode: "Материал для скилла",
    useUrl: "По ссылке",
    useText: "Вставить текст",
    sourceText: "Исходный текст",
    sourceTextHint: "От 80 символов. Подойдёт заметка, памятка или фрагмент страницы.",
    sourceTextPlaceholder: "Вставьте материал, на который должен опираться агент",
    sourceTextMissing: "Вставьте текст страницы.",
    sourceTextTooShort: "Вставьте не меньше 80 символов исходного текста.",
    sourceTextTooLong: "Сократите исходный текст до 50 000 символов.",
    sourceFallback: "Если сайт закрыт или требует входа, выберите «Вставить текст».",
    settings: "Формат и параметры",
    generic: "Универсальный",
    target: "Куда установите скилл",
    others: "Другие",
    includeAgents: "Добавить субагентов",
    agentNames: "Исследователь и ревьюер",
    generating: "Читаем и собираем…",
    createSkill: "Создать скилл",
    createSubagent: "Создать скилл субагента",
    cancel: "Остановить сборку",
    ai: "AI-доработка подключена",
  },
  en: {
    heading: "Source and task",
    skillType: "Who will use the instructions?",
    agent: "For the main agent",
    subagent: "For a subagent",
    role: "Subagent role",
    researcher: "Researcher",
    reviewer: "Reviewer",
    task: "Subagent task (optional)",
    taskPlaceholder: "For example, check navigation rules against the screens",
    taskTooLong: "Shorten the subagent task to 1,500 characters.",
    url: "Page URL",
    optionalUrl: "Source link (if available)",
    urlMissing: "Enter the page URL.",
    urlInvalid: "Enter a public HTTP or HTTPS address, such as https://example.com.",
    tryExample: "Use Drams example",
    exampleTopic: "Principles of good design",
    exampleFocus: "Apply Dieter Rams’s principles to interfaces, with an emphasis on clarity, usefulness, and restraint.",
    exampleText: "Notes on Drams. The cards show buttons, switches, sliders, and dials inspired by Dieter Rams’s appliances. The position and shape of each control suggest how to use it. Orange marks an action or the current position. Labels remain visible when a control is inactive. When reviewing an interface, connect every detail to a user task and check that the controls work without a mouse.",
    topic: "Skill name (optional)",
    topicPlaceholder: "For example, navigation review",
    focus: "What should the agent do?",
    focusPlaceholder: "For example, review navigation using the rules in this guide",
    designStarters: "Design templates",
    sourceMode: "Material for the skill",
    useUrl: "Read the URL",
    useText: "Paste text",
    sourceText: "Source text",
    sourceTextHint: "At least 80 characters. Paste notes, a guide, or a page excerpt.",
    sourceTextPlaceholder: "Paste the material you want the agent to use",
    sourceTextMissing: "Paste the page text.",
    sourceTextTooShort: "Paste at least 80 characters of source text.",
    sourceTextTooLong: "Shorten the source text to 50,000 characters.",
    sourceFallback: "If the site blocks access or requires a login, choose “Paste text.”",
    settings: "Format and options",
    generic: "Universal",
    target: "Where will you install the skill?",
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

function focusField(field: HTMLInputElement | HTMLTextAreaElement | null) {
  if (!field) return;
  field.focus({ preventScroll: true });
  field.closest(".field")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function validateField(
  name: ValidationField,
  field: HTMLInputElement | HTMLTextAreaElement,
): ValidationIssue | undefined {
  const value = field.value.trim();
  if (name === "url") {
    if (!value) return field.required ? "urlMissing" : undefined;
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
  onClearError,
  error,
  mode,
  language = "ru",
}: {
  busy: boolean;
  onGenerate: (input: GenerateInput) => void;
  onCancel: () => void;
  onClearError: () => void;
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
  const [subagentRole, setSubagentRole] = useState<SubagentRole>("researcher");
  const [subagentTask, setSubagentTask] = useState("");
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const pastedSource = useRef<HTMLTextAreaElement>(null);
  const createAction = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const action = createAction.current;
    if (!action || typeof IntersectionObserver === "undefined") return;
    let inView = false;
    const syncVisibility = () => action.toggleAttribute("data-visible", inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.75;
      syncVisibility();
    }, { threshold: 0.75 });
    observer.observe(action);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  function chooseSource(next: "url" | "text") {
    setSourceMode(next);
    setValidationErrors((current) => ({ ...current, url: undefined, manualText: undefined }));
    onClearError();
  }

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

    for (const name of ["manualText", "url", "subagentTask"] as const) {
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
      focusField(firstInvalid);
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
    setValidationErrors((current) => ({ ...current, url: undefined, manualText: undefined }));
    onClearError();
    if (isStaticSite || sourceMode === "text") {
      setSourceMode("text");
      setManualText(t.exampleText);
    }
  }
  return (
    <section className="source-panel" aria-labelledby="source-heading">
      <h2 id="source-heading">{t.heading}</h2>
      <form className="ym-disable-submit" noValidate onSubmit={submit}>
        <fieldset disabled={busy} className="form-fields">
          <div className="manual-source">
            <Segmented
              label={t.sourceMode}
              value={sourceMode}
              onChange={chooseSource}
              options={[
                { value: "url", label: t.useUrl },
                { value: "text", label: t.useText },
              ]}
            />
            {sourceMode === "text" && (
              <Field
                label={t.sourceText}
                hint={t.sourceTextHint}
                error={fieldError("manualText")}
              >
                {(id, descriptionId) => (
                  <textarea
                    className="ym-disable-keys"
                    id={id}
                    name="manualText"
                    ref={pastedSource}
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
            <Field label={sourceMode === "url" ? t.url : t.optionalUrl} error={fieldError("url")}>
              {(id, descriptionId) => (
                <div className="input-icon">
                  <Globe size={17} aria-hidden="true" />
                  <input
                    className="ym-disable-keys"
                    id={id}
                    name="url"
                    type="url"
                    placeholder="https://example.com/guide"
                    required={sourceMode === "url"}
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
              <Plus size={14} aria-hidden="true" />
              {t.tryExample}
            </button>
            {isStaticSite && sourceMode === "url" && (
              <p>{t.sourceFallback}</p>
            )}
          </div>
          <Field
            label={t.topic}
          >
            {(id, hintId) => (
              <input
                className="ym-disable-keys"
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
          <Field label={t.focus}>
            {(id) => (
              <textarea
                className="ym-disable-keys"
                id={id}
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
                  <SelectMenu<SubagentRole>
                    id={id}
                    label={t.role}
                    value={subagentRole}
                    onChange={setSubagentRole}
                    disabled={busy}
                    variant="field"
                    options={[
                      { value: "researcher", label: t.researcher },
                      { value: "reviewer", label: t.reviewer },
                    ]}
                  />
                )}
              </Field>
              <Field label={t.task} error={fieldError("subagentTask")}>
                {(id, descriptionId) => (
                  <textarea
                    className="ym-disable-keys"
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
          <details className="form-disclosure">
            <summary>
              <span className="form-disclosure__label">{t.settings}</span>
              <span className="form-disclosure__value">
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
            <p className="ym-hide-content">{language === "en" ? englishGenerationError(error) : error}</p>
            {sourceMode === "url" && (
              <Button type="button" onClick={() => {
                flushSync(() => chooseSource("text"));
                focusField(pastedSource.current);
              }}>
                {t.useText}
              </Button>
            )}
          </Notice>
        )}
        <div className="source-panel__action" ref={createAction}>
          <Button type="submit" variant="primary" className="generate-button" disabled={busy}>
            {busy ? (
              <LoaderCircle size={18} className="spin" aria-hidden="true" />
            ) : (
              <ScanLine size={18} aria-hidden="true" />
            )}
            <span>{busy ? t.generating : purpose === "subagent" ? t.createSubagent : t.createSkill}</span>
          </Button>
          {!busy && (
            <span className="source-panel__sparks" aria-hidden="true">
              <span /><span /><span /><span /><span /><span />
            </span>
          )}
        </div>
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
