import { useId, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  FileCode2,
  FolderArchive,
  Globe,
  LayoutGrid,
  Link2,
  Save,
  Search,
} from "lucide-react";
import type { Language } from "../../lib/preferences.ts";
import { Button } from "../atoms/Button.tsx";
import { CatalogArt } from "../molecules/CatalogArt.tsx";
import "./Onboarding.css";

const steps = [
  { id: "source", icon: Link2, destination: "builder" },
  { id: "editor", icon: FileCode2, destination: "builder" },
  { id: "templates", icon: LayoutGrid, destination: "templates" },
  { id: "export", icon: FolderArchive, destination: "guide" },
] as const;

type Step = (typeof steps)[number]["id"];

const copy = {
  ru: {
    heading: "Знакомство с интерфейсом",
    progress: "Шаги знакомства",
    extension: "На компьютере откройте расширение на нужной странице. Нажмите «Анализировать страницу», выберите шаблон и скачайте скилл.",
    links: {
      builder: "Открыть конструктор",
      templates: "Открыть шаблоны",
      guide: "Как установить скилл",
    },
    steps: {
      source: {
        label: "Источник",
        heading: "Добавьте материал и задачу",
        tip: "Вставьте ссылку или текст в конструктор и укажите задачу для агента.",
      },
      editor: {
        label: "Редактор",
        heading: "Проверьте инструкции",
        tip: "Выберите файл в меню над редактором. Отредактируйте Markdown или проверьте результат во вкладке «Просмотр».",
      },
      templates: {
        label: "Шаблоны",
        heading: "Возьмите готовый метод",
        tip: "В локальном каталоге выберите раздел или найдите метод по названию. Откройте карточку, чтобы проверить, подходит ли шаблон для задачи.",
      },
      export: {
        label: "Экспорт",
        heading: "Сохраните или скачайте скилл",
        tip: "Сохраните скилл в библиотеке браузера или выберите платформу и скачайте ZIP для установки в проект.",
      },
    },
    sample: {
      source: "Материалы и задача",
      urlMode: "По ссылке",
      pasteMode: "Вставить текст",
      url: "Ссылка на страницу",
      task: "Что должен делать агент",
      example: "Проверяй навигацию и отмечай, где не виден следующий шаг.",
      edit: "Редактор",
      preview: "Просмотр",
      markdown: "Исходник",
      markdownTitle: "Проверка навигации",
      markdownTask: "Проверь пути к основным экранам.",
      markdownResult: "Отметь, где не виден следующий шаг.",
      search: "Найти шаблон",
      research: "Поиск идей и исследования",
      team: "Работа в команде",
      install: "Для установки в",
      save: "Сохранить",
      markdownDownload: "Скачать SKILL.md",
      archiveDownload: "Скачать ZIP",
    },
  },
  en: {
    heading: "Explore the interface",
    progress: "Tour steps",
    extension: "On desktop, open the extension on the page you want to use. Select Analyze page, choose a template, then export the skill.",
    links: {
      builder: "Open the builder",
      templates: "Browse templates",
      guide: "How to install a skill",
    },
    steps: {
      source: {
        label: "Source",
        heading: "Add a source and task",
        tip: "Paste a link or text into the builder and describe the task for your agent.",
      },
      editor: {
        label: "Editor",
        heading: "Review the instructions",
        tip: "Choose a file in the menu above the editor. Edit the Markdown or check how it looks in Preview.",
      },
      templates: {
        label: "Templates",
        heading: "Start from an existing method",
        tip: "In the local catalog, browse categories or search by name. Open a card to see if the template fits your task.",
      },
      export: {
        label: "Export",
        heading: "Save or download the skill",
        tip: "Save the skill in your browser library, or choose Codex or Claude and download the ZIP to install in your project.",
      },
    },
    sample: {
      source: "Source and task",
      urlMode: "Read the URL",
      pasteMode: "Paste text",
      url: "Page URL",
      task: "What should the agent do?",
      example: "Review navigation and flag unclear next steps.",
      edit: "Editor",
      preview: "Preview",
      markdown: "Source",
      markdownTitle: "Navigation review",
      markdownTask: "Check the paths to key screens.",
      markdownResult: "Flag where the next step is unclear.",
      search: "Find a template",
      research: "Discovery and research",
      team: "Team collaboration",
      install: "Install in",
      save: "Save",
      markdownDownload: "Download SKILL.md",
      archiveDownload: "Download ZIP",
    },
  },
};

function TourPreview({ step, language }: { step: Step; language: Language }) {
  const t = copy[language].sample;

  return (
    <div className="onboarding__preview" aria-hidden="true">
      {step === "source" ? (
        <div className="onboarding__sample">
          <strong>{t.source}</strong>
          <div className="onboarding__segments">
            <span data-selected>{t.urlMode}</span><span>{t.pasteMode}</span>
          </div>
          <div className="onboarding__fields">
            <div>
              <span className="onboarding__field-name">{t.url}</span>
              <span className="onboarding__field onboarding__url"><Globe size={15} />https://example.com/guide</span>
            </div>
            <div>
              <span className="onboarding__field-name">{t.task}</span>
              <span className="onboarding__field">{t.example}</span>
            </div>
          </div>
        </div>
      ) : step === "editor" ? (
        <div className="onboarding__sample">
          <span className="onboarding__file"><FileCode2 size={15} />SKILL.md <ChevronDown size={12} /></span>
          <div className="onboarding__segments">
            <span data-selected>{t.edit}</span><span>{t.preview}</span><span>{t.markdown}</span>
          </div>
          <div className="onboarding__code">
            <span># {t.markdownTitle}</span><span>- {t.markdownTask}</span><span>- {t.markdownResult}</span>
          </div>
        </div>
      ) : step === "templates" ? (
        <div className="onboarding__sample">
          <span className="onboarding__field"><Search size={16} />{t.search}</span>
          <div className="onboarding__cards">
            {[{ title: t.research, kind: 4 }, { title: t.team, kind: 1 }].map(({ title, kind }) => (
              <div key={kind} className="onboarding__card">
                <CatalogArt title={title} kind={kind} compact />
                <strong>{title}</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="onboarding__sample">
          <span className="onboarding__file"><FileCode2 size={15} />SKILL.md</span>
          <div className="onboarding__install">
            <span>{t.install} <strong>Codex</strong> <ChevronDown size={12} /></span>
            <span><Save size={15} />{t.save}</span>
          </div>
          <div className="onboarding__downloads">
            <span className="onboarding__field"><FileCode2 size={16} />{t.markdownDownload}</span>
            <span className="onboarding__field onboarding__archive"><FolderArchive size={16} />{t.archiveDownload}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function Onboarding({
  language = "ru",
  builderHref,
  templatesHref,
  guideHref,
}: {
  language?: Language;
  builderHref: string;
  templatesHref: string;
  guideHref: string;
}) {
  const id = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const { id: active, destination } = steps[activeIndex];
  const t = copy[language];
  const step = t.steps[active];
  const href = { builder: builderHref, templates: templatesHref, guide: guideHref }[destination];

  return (
    <section className="onboarding" aria-labelledby={`${id}-title`}>
      <h1 id={`${id}-title`}>{t.heading}</h1>
      <nav aria-label={t.progress}>
        <ol className="onboarding__steps">
          {steps.map(({ id: stepId, icon: Icon }, index) => (
            <li key={stepId}>
              <Button
                type="button"
                variant="ghost"
                className="onboarding__step"
                aria-current={stepId === active ? "step" : undefined}
                aria-controls={`${id}-body`}
                onClick={() => setActiveIndex(index)}
              >
                <Icon size={17} aria-hidden="true" />
                {t.steps[stepId].label}
              </Button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="onboarding__body" id={`${id}-body`}>
        <div className="onboarding__step-body" key={active}>
          <div className="onboarding__copy">
            <h2>{step.heading}</h2>
            <p>{step.tip}</p>
            {active === "source" && <p>{t.extension}</p>}
          </div>
          <TourPreview step={active} language={language} />
          <a className="onboarding__action button button--secondary" href={href}>
            {t.links[destination]} <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <span className="onboarding__announcement" role="status">{step.heading}</span>
      </div>
    </section>
  );
}
