import type { GenerationStage } from "../../../shared/generation-progress.ts";
import type { Language } from "../../lib/preferences.ts";
import "./BuildProgress.css";

const details = {
  ru: {
    reading: ["Читаем источник", "Извлекаем текст и проверяем ссылки на сайте."],
    selecting: ["Подбираем методы", "Выделяем материалы и шаги для вашей задачи."],
    assembling: ["Формируем скилл", "Собираем Markdown, источники и инструкции для агента."],
    reconnecting: ["Налаживаем связь", "Соединение прервалось. Повторяем запрос к сайту."],
    steps: ["Источник", "Методы", "Скилл"],
  },
  en: {
    reading: ["Reading the source", "Extracting text and checking links on the site."],
    selecting: ["Choosing methods", "Organizing sources and steps around your task."],
    assembling: ["Building the skill", "Preparing the Markdown, sources, and agent instructions."],
    reconnecting: ["Reconnecting", "The connection dropped. Retrying the request."],
    steps: ["Source", "Methods", "Skill"],
  },
};

export function BuildProgress({ stage, language }: { stage: GenerationStage; language: Language }) {
  const text = details[language];
  const step = stage === "assembling" ? 2 : stage === "selecting" ? 1 : 0;
  const [heading, description] = text[stage];
  return (
    <div className="build-progress" data-stage={stage}>
      <svg className="build-progress__diagram" width="148" height="98" viewBox="0 0 148 98" aria-hidden="true">
        <path className="build-progress__track" d="M8 70h132M14 57h120M23 44h102M42 17h64v64H42z" />
        <g className="build-progress__sheet">
          <path d="M52 29h34l13 13v35H52z" />
          <path d="M86 29v13h13M61 51h28m-28 7h22m-22 7h14" />
        </g>
        <path className="build-progress__beam" d="M30 47h88" />
        <circle cx="30" cy="47" r="2" />
        <circle cx="118" cy="47" r="2" />
      </svg>
      <div role="status" className="build-progress__copy">
        <strong key={stage}>{heading}</strong>
        <p>{description}</p>
      </div>
      <ol className="build-progress__steps" aria-hidden="true">
        {text.steps.map((label, index) => (
          <li key={label} data-state={index === step ? "current" : index < step ? "done" : "next"}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}
