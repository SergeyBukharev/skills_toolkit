import { useId } from "react";
import {
  Component,
  Waypoints,
  Type,
  Grid3X3,
  Palette,
  MousePointer2,
  CircleHelp,
  X,
} from "lucide-react";

const starters = [
  {
    icon: Waypoints,
    ru: {
      label: "Навигация",
      focus: "Собери карту маршрутов, уровни навигации и правила возврата. Проверь активный пункт, глубокие ссылки и поведение на мобильном.",
    },
    en: {
      label: "Navigation",
      focus: "Map the routes, navigation levels, and back behavior. Check the active item, deep links, and what happens on mobile.",
    },
  },
  {
    icon: Component,
    ru: {
      label: "Компоненты",
      focus: "Разложи дизайн-систему на компоненты, варианты, состояния и токены. Отметь дубли, устаревшие варианты, пробелы и порядок миграции.",
    },
    en: {
      label: "Components",
      focus: "List the design system’s components, variants, states, and tokens. Identify duplicates, deprecated variants, gaps, and the order of migration.",
    },
  },
  {
    icon: Type,
    ru: {
      label: "Типографика",
      focus: "Собери роли текста, гарнитуры, размеры, насыщенность и межстрочный интервал. Проверь кириллицу, доступность и адаптацию на малых экранах.",
    },
    en: {
      label: "Typography",
      focus: "Document text roles, typefaces, sizes, weights, and line heights. Check Cyrillic support, accessibility, and readability on small screens.",
    },
  },
  {
    icon: Grid3X3,
    ru: {
      label: "Сетки",
      focus: "Зафиксируй колонки, контейнеры, интервалы и точки перелома. Приведи правила высоты и ширины блоков, перестройки и переполнения на узком экране.",
    },
    en: {
      label: "Grids",
      focus: "Document columns, containers, spacing, and breakpoints. Include sizing rules and explain how layouts reflow or handle overflow on narrow screens.",
    },
  },
  {
    icon: Palette,
    ru: {
      label: "Палитра",
      focus: "Сопоставь цвета с семантическими токенами и проверь реальные пары переднего плана и фона в светлой и тёмной темах. Применяй WCAG 2.2 AA (1.4.1, 1.4.3, 1.4.11): контраст обычного текста не ниже 4,5:1, крупного текста не ниже 3:1. Значимые иконки, границы элементов управления и индикаторы состояния должны различаться на соседнем фоне с контрастом не ниже 3:1, где это требуется. Проверь состояния фокуса, ошибки и выбора. Передавай смысл также подписью, иконкой или формой. Верни таблицу: пара цветов, контраст, критерий, статус и предлагаемое исправление. Критерии: https://www.w3.org/TR/WCAG22/.",
    },
    en: {
      label: "Palette",
      focus: "Map colors to semantic tokens and test the foreground and background pairs used in light and dark themes. Apply WCAG 2.2 AA (1.4.1, 1.4.3, 1.4.11). Use at least 4.5:1 for regular text, 3:1 for large text, and 3:1 against adjacent colors for meaningful icons, control boundaries, and state indicators where required. Check focus, error, and selected states. Convey meaning through a label, icon, or shape as well. Return a table with the color pair, ratio, criterion, status, and suggested fix. Criteria: https://www.w3.org/TR/WCAG22/.",
    },
  },
  {
    icon: MousePointer2,
    ru: {
      label: "Поведение",
      focus: "Опиши сценарии пользователя, триггеры, состояния загрузки, пустоты и ошибки. Раздели наблюдения и гипотезы, приведи источник и предложи способ проверки.",
    },
    en: {
      label: "Interaction",
      focus: "Describe user flows, triggers, and loading, empty, and error states. Distinguish observations from assumptions, cite the source, and propose how to verify the findings.",
    },
  },
];

const copy = {
  ru: {
    label: "Шаблоны для дизайнеров",
    help: "Как работают шаблоны",
    instructions: "Шаблон заполнит поле «Что изучить». Проверьте текст и уточните его перед сборкой.",
    close: "Закрыть подсказку о шаблонах",
  },
  en: {
    label: "Design templates",
    help: "How templates work",
    instructions: "A template fills in “What to research.” Review the text and adapt it before you build.",
    close: "Close the template help",
  },
};

export function DesignStarters({
  focus,
  onChoose,
  language = "ru",
}: {
  focus: string;
  onChoose: (focus: string) => void;
  language?: "ru" | "en";
}) {
  const helpId = useId();
  const t = copy[language];
  return (
    <>
      <div
        className="design-starters"
        role="group"
        aria-label={t.label}
      >
        {starters.map(({ icon: Icon, en, ru }) => {
          const { label, focus: instruction } = language === "en" ? en : ru;
          return (
            <button
              type="button"
              key={en.label}
              aria-pressed={focus === en.focus || focus === ru.focus}
              onClick={() => onChoose(instruction)}
            >
              <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <button className="hint-trigger" type="button" popoverTarget={helpId}>
        <CircleHelp size={16} aria-hidden="true" /> {t.help}
      </button>
      <div
        id={helpId}
        popover="auto"
        className="hint-popover"
        role="group"
        aria-label={t.help}
      >
        <p>{t.instructions}</p>
        <button
          className="icon-button"
          type="button"
          popoverTarget={helpId}
          popoverTargetAction="hide"
          aria-label={t.close}
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
