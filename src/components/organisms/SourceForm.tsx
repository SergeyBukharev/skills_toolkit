import { useState } from "react";
import { Globe, LoaderCircle, Plus, ScanLine } from "lucide-react";
import type { GenerateInput, Target } from "../../../shared/types.ts";
import { Button } from "../atoms/Button.tsx";
import { Field } from "../molecules/Field.tsx";
import { Segmented } from "../molecules/Segmented.tsx";
import { DepthSelector } from "../molecules/DepthSelector.tsx";
import { DesignStarters } from "../molecules/DesignStarters.tsx";
import { isStaticSite } from "../../lib/generate.ts";

export function SourceForm({
  busy,
  onGenerate,
  onCancel,
  error,
  mode,
}: {
  busy: boolean;
  onGenerate: (input: GenerateInput) => void;
  onCancel: () => void;
  error: string;
  mode: string;
}) {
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
  function useExample() {
    setUrl("https://drams.framer.website/");
    setTopic("Принципы хорошего дизайна");
    setFocus(
      "Применение принципов Дитера Рамса к интерфейсам: понятность, полезность, визуальная сдержанность.",
    );
    if (isStaticSite) {
      setSourceMode("text");
      setManualText(
        "Заметки к Drams. В карточках показаны кнопки, переключатели, ползунки и регуляторы в духе приборов Дитера Рамса. По положению и форме элемента должно быть ясно, как им пользоваться. Оранжевый отмечает действие или текущую позицию. Подписи остаются видимыми, даже когда компонент неактивен. При проверке интерфейса сопоставьте каждую деталь с задачей пользователя и проверьте управление без мыши.",
      );
    }
  }
  return (
    <section className="source-panel" aria-labelledby="source-heading">
      <h2 id="source-heading">Источник и задача</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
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
        }}
      >
        <fieldset disabled={busy} className="form-fields">
          <Segmented
            label="Тип скилла"
            value={purpose}
            onChange={setPurpose}
            options={[
              { value: "skill", label: "Для агента" },
              { value: "subagent", label: "Для субагента" },
            ]}
          />
          {purpose === "subagent" && (
            <div className="subagent-options">
              <Field label="Роль субагента">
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
                    <option value="researcher">Исследователь</option>
                    <option value="reviewer">Ревьюер</option>
                  </select>
                )}
              </Field>
              <Field label="Задача субагента (необязательно)">
                {(id) => (
                  <textarea
                    id={id}
                    data-dictation
                    rows={2}
                    maxLength={1500}
                    value={subagentTask}
                    onChange={(event) => setSubagentTask(event.target.value)}
                    placeholder="Например, сверить правила навигации с экранами"
                  />
                )}
              </Field>
            </div>
          )}
          <Field label="Ссылка на страницу">
            {(id) => (
              <div className="input-icon">
                <Globe size={17} />
                <input
                  id={id}
                  name="url"
                  type="url"
                  placeholder="https://example.com/guide"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  autoComplete="url"
                  maxLength={2048}
                />
              </div>
            )}
          </Field>
          <button className="example-link" type="button" onClick={useExample}>
            <Plus size={14} />
            Попробовать пример Drams
          </button>
          <Field
            label="Название скилла"
            hint="Если оставить пустым, возьмём заголовок страницы."
          >
            {(id, hintId) => (
              <input
                id={id}
                aria-describedby={hintId}
                name="topic"
                data-dictation
                placeholder="Например, дизайн интерфейсов"
                maxLength={120}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Что изучить"
            hint="Укажите, какие сведения собрать и как их применить."
          >
            {(id, hintId) => (
              <textarea
                id={id}
                aria-describedby={hintId}
                name="focus"
                data-dictation="default"
                rows={3}
                placeholder="Например, как устроена навигация"
                maxLength={1500}
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
              />
            )}
          </Field>
          <details className="form-disclosure">
            <summary>Шаблоны для дизайнеров</summary>
            <DesignStarters focus={focus} onChoose={setFocus} />
          </details>
          <div className="manual-source">
            <Segmented
              label="Откуда взять материал"
              value={sourceMode}
              onChange={setSourceMode}
              options={[
                { value: "url", label: "По ссылке" },
                { value: "text", label: "Вставить текст" },
              ]}
            />
            {sourceMode === "text" && (
              <Field
                label="Текст страницы"
                hint="Не меньше 80 символов. Ссылка сохранится как источник."
              >
                {(id, hintId) => (
                  <textarea
                    id={id}
                    aria-describedby={hintId}
                    data-dictation
                    rows={5}
                    required
                    minLength={80}
                    maxLength={50000}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Скопируйте сюда нужный фрагмент страницы"
                  />
                )}
              </Field>
            )}
            {isStaticSite && sourceMode === "url" && (
              <p>
                Если страница не&nbsp;читается по&nbsp;ссылке, вставьте её
                текст.
              </p>
            )}
          </div>
          <details className="form-disclosure">
            <summary>
              Настройки сборки{" "}
              <span>
                {target === "claude"
                  ? "Claude"
                  : target === "codex"
                    ? "Codex"
                    : "Универсальный"}
              </span>
            </summary>
            <div className="form-row-label">Формат пакета</div>
            <Segmented<Target>
              label="Формат пакета"
              value={target}
              onChange={setTarget}
              options={[
                { value: "codex", label: "Codex" },
                { value: "claude", label: "Claude" },
                { value: "generic", label: "Другие" },
              ]}
            />
            {sourceMode === "url" && (
              <DepthSelector value={depth} onChange={setDepth} />
            )}
            {purpose === "skill" && (
              <label className="switch-row">
                <span>
                  <strong>Добавить субагентов</strong>
                  <small>Исследователь и ревьюер</small>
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
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
        <Button
          type="submit"
          variant="primary"
          className="generate-button"
          disabled={busy}
        >
          {busy ? (
            <LoaderCircle size={18} className="spin" />
          ) : (
            <ScanLine size={18} />
          )}{" "}
          {busy
            ? "Читаем и собираем…"
            : purpose === "subagent"
              ? "Создать скилл субагента"
              : "Создать скилл"}
        </Button>
        {busy ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            className="cancel-button"
          >
            Отменить ожидание
          </Button>
        ) : (
          mode === "ai" && (
            <p className="form-footnote">AI-доработка подключена</p>
          )
        )}
      </form>
    </section>
  );
}
