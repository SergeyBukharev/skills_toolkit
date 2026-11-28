import { useState } from "react";
import {
  Globe,
  LoaderCircle,
  Plus,
  ScanLine,
  SlidersHorizontal,
} from "lucide-react";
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
      <div className="panel-heading">
        <span className="eyebrow">ИСТОЧНИК</span>
        <span className="panel-heading__icon">
          <SlidersHorizontal size={16} />
        </span>
      </div>
      <h2 id="source-heading">Материалы и задача</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onGenerate({
            url,
            topic,
            focus,
            depth,
            target,
            includeAgents: agents,
            ...(sourceMode === "text" ? { manualText } : {}),
          });
        }}
      >
        <fieldset disabled={busy} className="form-fields">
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
            Подставить пример с Drams
          </button>
          <Field
            label="Название скилла"
            hint="Необязательно — определим из страницы"
          >
            {(id) => (
              <input
                id={id}
                name="topic"
                data-dictation
                placeholder="Например, дизайн интерфейсов"
                maxLength={120}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            )}
          </Field>
          <div className="form-row-label">Шаблоны для дизайнеров</div>
          <DesignStarters focus={focus} onChoose={setFocus} />
          <Field
            label="Фокус исследования"
            hint="Что агент должен уметь после чтения?"
          >
            {(id) => (
              <textarea
                id={id}
                name="focus"
                data-dictation="default"
                rows={3}
                placeholder="Какие принципы изучить и как их применять…"
                maxLength={1500}
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
              />
            )}
          </Field>
          <div className="form-row-label">Формат для агента</div>
          <Segmented<Target>
            label="Формат для агента"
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
          <label className="switch-row">
            <span>
              <strong>Добавить субагентов</strong>
              <small>Исследователь и ревьюер</small>
            </span>
            <input
              type="checkbox"
              checked={agents}
              onChange={(e) => setAgents(e.target.checked)}
            />
            <span className="switch" aria-hidden="true" />
          </label>
          <div className="manual-source">
            <div className="form-row-label">Способ чтения</div>
            <Segmented
              label="Способ чтения"
              value={sourceMode}
              onChange={setSourceMode}
              options={[
                { value: "url", label: "Читать URL" },
                { value: "text", label: "Вставить текст" },
              ]}
            />
            {sourceMode === "text" && (
              <Field label="Текст страницы">
                {(id) => (
                  <textarea
                    id={id}
                    data-dictation
                    rows={5}
                    required
                    minLength={80}
                    maxLength={50000}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="От 80 символов…"
                  />
                )}
              </Field>
            )}
            {isStaticSite && sourceMode === "url" && (
              <p>
                Если сайт ограничивает чтение из браузера, выберите «Вставить
                текст».
              </p>
            )}
          </div>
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
          {busy ? "Читаем и собираем…" : "Создать скилл"}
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
          <p className="form-footnote">
            {mode === "ai"
              ? "С AI-доработкой через настроенный API"
              : "Работает без API-ключа и регистрации"}
          </p>
        )}
      </form>
    </section>
  );
}
