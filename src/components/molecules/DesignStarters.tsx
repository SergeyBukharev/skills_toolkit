import {
  Component,
  Waypoints,
  Type,
  Grid3X3,
  Palette,
  MousePointer2,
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
      "Сопоставь базовые цвета с семантическими токенами. Проверь контраст текста и контролов, светлую и тёмную темы и состояния фокуса, ошибки и отключения.",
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
  return (
    <div
      className="design-starters"
      role="group"
      aria-label="Шаблоны для дизайнеров"
    >
      {starters.map(({ label, icon: Icon, focus: instruction }) => (
        <button
          type="button"
          key={label}
          title={instruction}
          aria-pressed={focus === instruction}
          onClick={() => onChoose(instruction)}
        >
          <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
