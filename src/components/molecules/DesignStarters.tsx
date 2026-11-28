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
    label: "Навигация",
    icon: Waypoints,
    focus:
      "Собери карту маршрутов, уровни навигации и правила возврата. Проверь активный пункт, глубокие ссылки и поведение на мобильном.",
  },
  {
    label: "Компоненты",
    icon: Component,
    focus:
      "Разложи дизайн-систему на компоненты, варианты, состояния и токены. Отметь дубли, устаревшие варианты, пробелы и порядок миграции.",
  },
  {
    label: "Типографика",
    icon: Type,
    focus:
      "Собери роли текста, гарнитуры, размеры, насыщенность и межстрочный интервал. Проверь кириллицу, доступность и адаптацию на малых экранах.",
  },
  {
    label: "Сетки",
    icon: Grid3X3,
    focus:
      "Зафиксируй колонки, контейнеры, интервалы и точки перелома. Приведи правила высоты и ширины блоков, перестройки и переполнения на узком экране.",
  },
  {
    label: "Палитра",
    icon: Palette,
    focus:
      "Сопоставь цвета с семантическими токенами и проверь реальные пары переднего плана и фона в светлой и тёмной темах. Применяй WCAG 2.2 AA (1.4.1, 1.4.3, 1.4.11): контраст обычного текста не ниже 4,5:1, крупного текста не ниже 3:1. Значимые иконки, границы элементов управления и индикаторы состояния должны различаться на соседнем фоне с контрастом не ниже 3:1, где это требуется. Проверь состояния фокуса, ошибки и выбора. Передавай смысл также подписью, иконкой или формой. Верни таблицу: пара цветов, контраст, критерий, статус и предлагаемое исправление. Критерии: https://www.w3.org/TR/WCAG22/.",
  },
  {
    label: "Поведение",
    icon: MousePointer2,
    focus:
      "Опиши сценарии пользователя, триггеры, состояния загрузки, пустоты и ошибки. Раздели наблюдения и гипотезы, приведи источник и предложи способ проверки.",
  },
];

export function DesignStarters({
  focus,
  onChoose,
}: {
  focus: string;
  onChoose: (focus: string) => void;
}) {
  const helpId = useId();
  return (
    <>
      <div
        className="design-starters"
        role="group"
        aria-label="Шаблоны для дизайнеров"
      >
        {starters.map(({ label, icon: Icon, focus: instruction }) => (
          <button
            type="button"
            key={label}
            aria-pressed={focus === instruction}
            onClick={() => onChoose(instruction)}
          >
            <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <button className="hint-trigger" type="button" popoverTarget={helpId}>
        <CircleHelp size={16} aria-hidden="true" /> Как работают шаблоны
      </button>
      <div
        id={helpId}
        popover="auto"
        className="hint-popover"
        role="group"
        aria-label="Как работают шаблоны"
      >
        <p>
          Шаблон заполнит поле «Что изучить». Проверьте текст и&nbsp;уточните
          его перед сборкой.
        </p>
        <button
          className="icon-button"
          type="button"
          popoverTarget={helpId}
          popoverTargetAction="hide"
          aria-label="Закрыть подсказку о шаблонах"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
