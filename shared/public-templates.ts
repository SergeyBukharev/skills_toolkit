import metadata from "./public-templates.json" with { type: "json" };
import type { CatalogEntry, CatalogSection, SkillPackage } from "./types.ts";

export const publicCatalogPath = "templates/";

export const templateSections = [
  {
    ru: ["Процессы и выпуск", "Найти узкие места и наладить работу"],
    en: ["Delivery and workflows", "Find bottlenecks and improve delivery"],
    steps: [
      "Уточни границы процесса, его результат и участников.",
      "Сопоставь этапы работы по фактическим данным о времени, ожидании и возвратах.",
      "Выбери одно изменение процесса и определи, как измерить его эффект после рабочего цикла.",
    ],
    outcome: "Карта текущего процесса, наблюдения об узких местах и план проверки одного улучшения.",
  },
  {
    ru: ["Работа в команде", "Договориться о ролях и способах работы"],
    en: ["Team collaboration", "Agree on roles and ways of working"],
    steps: [
      "Опиши рабочую ситуацию, интересы участников и решение, которое им предстоит принять.",
      "Разбери один конкретный пример и покажи, где участники расходятся в ожиданиях.",
      "Сформулируй договорённость, укажи её владельца и предложи момент для проверки.",
    ],
    outcome: "Рабочая договорённость с ответственным, следующим действием и способом проверить эффект.",
  },
  {
    ru: ["Культура и структура", "Разобраться, как устроена организация"],
    en: ["Culture and structure", "Understand how an organization works"],
    steps: [
      "Опиши, как сегодня распределены ответственность и право принимать решения.",
      "Проверь свои предположения на нескольких рабочих ситуациях и отметь расхождения.",
      "Предложи один обратимый эксперимент и условия, при которых его стоит продолжить.",
    ],
    outcome: "Описание наблюдаемой практики, гипотеза о причине проблемы и план обратимого эксперимента.",
  },
  {
    ru: ["Управление изменениями", "Спланировать переход к новому"],
    en: ["Change management", "Plan a transition"],
    steps: [
      "Определи ожидаемое изменение, затронутых людей и ограничения перехода.",
      "Проверь риски перехода и собери обратную связь о первом шаге от его участников.",
      "Составь план пилота с ответственными, сигналами прогресса и условиями пересмотра.",
    ],
    outcome: "План пилота с ожидаемым результатом, ответственными и датой проверки.",
  },
  {
    ru: ["Поиск идей и исследования", "Узнать, что нужно людям"],
    en: ["Discovery and research", "Find out what people need"],
    steps: [
      "Уточни исследовательский вопрос, группу людей и ситуацию, которую нужно понять.",
      "Запиши наблюдения или альтернативы и укажи, какие выводы опираются на предположения.",
      "Сформулируй следующий вопрос или короткую проверку, которая поможет принять решение.",
    ],
    outcome: "Краткая сводка наблюдений и идей с вопросом для дальнейшей проверки.",
  },
  {
    ru: ["Проверка идей", "Проверить, решает ли идея проблему"],
    en: ["Idea validation", "Test whether an idea solves the problem"],
    steps: [
      "Сформулируй проверяемое допущение и задай критерий результата до сбора данных.",
      "Выбери сопоставимый сценарий, способ наблюдения и ограничения проверки.",
      "Сопоставь результат с критерием и зафиксируй решение о следующем шаге.",
    ],
    outcome: "План проверки или вывод по её итогам с полученными данными, ограничениями и следующим решением.",
  },
  {
    ru: ["Развитие продукта", "Выбрать следующее улучшение"],
    en: ["Product development", "Choose the next improvement"],
    steps: [
      "Уточни сегмент, бизнес-цель и наблюдаемый результат, который нужно изменить.",
      "Сравни варианты по данным о поведении людей, рискам и необходимым усилиям.",
      "Выбери ближайшее улучшение и опиши, как команда поймёт, сработало ли оно.",
    ],
    outcome: "Обоснованное продуктовое решение с данными, компромиссами и критериями проверки.",
  },
  {
    ru: ["Управление бэклогом", "Решить, что делать сначала"],
    en: ["Backlog management", "Decide what to do first"],
    steps: [
      "Уточни цель планирования, горизонт и доступную ёмкость команды.",
      "Сравни инициативы по согласованным критериям и явно укажи зависимости.",
      "Собери приоритетный порядок и договорись, когда нужно заново проверить приоритеты.",
    ],
    outcome: "Приоритетный список с аргументами, зависимостями и причинами отложить часть работы.",
  },
] as const;

export interface PublicTemplate extends CatalogEntry {
  sections: number[];
}

export const publicTemplates: PublicTemplate[] = metadata.map((entry) => ({
  ...entry,
  categories: entry.sections.map((index) => templateSections[index].ru[0]),
}));

const templatesBySlug = new Map(publicTemplates.map((template) => [template.slug, template]));

export const publicCatalog = {
  entries: publicTemplates,
  sections: templateSections.map(({ ru }, index): CatalogSection => {
    const entries = publicTemplates.filter(({ sections }) => sections.includes(index));
    return {
      title: ru[0],
      groups: [{ title: ru[0], ids: entries.map(({ id }) => id) }],
      tree: [{ title: ru[0], children: entries.map(({ id, title }) => ({ id, title, children: [] })) }],
    };
  }),
  unmatchedLinks: [],
  unassignedIds: [],
};

export function publicTemplatePath(slug: string) {
  return `${publicCatalogPath}${slug}/`;
}

export function publicTemplateForPath(pathname: string, base: string) {
  if (!pathname.startsWith(base)) return;
  const match = /^templates\/([a-z0-9-]+)(?:\/(?:index\.html)?)?$/.exec(pathname.slice(base.length));
  return match ? templatesBySlug.get(match[1]) : undefined;
}

export function isPublicCatalogPath(pathname: string, base: string) {
  return pathname.startsWith(base) && /^templates(?:\/(?:index\.html)?)?$/.test(pathname.slice(base.length));
}

export function publicTemplateEditorHref(base: string, slug: string) {
  return `${base}#create?template=${slug}`;
}

export function publicTemplateForEditor(hash: string) {
  const match = /^#create\?template=([a-z0-9-]+)$/.exec(hash);
  return match ? templatesBySlug.get(match[1]) : undefined;
}

const methodSteps: Record<string, readonly string[]> = {
  "ab-experiment": [
    "Опиши различие между вариантами и сформулируй гипотезу об эффекте.",
    "Выбери единицу случайного назначения, основную и защитные метрики, минимальный интересующий эффект.",
    "Задай срок или объём выборки до начала теста. Затем проверь качество назначения и оцени неопределённость эффекта.",
  ],
  "kanban-flow-design": [
    "Нарисуй реальный путь работы от поступления запроса до готового результата.",
    "Согласуй условия перехода и начальные лимиты незавершённой работы там, где накапливаются задачи.",
    "Сравни время прохождения, число завершённых задач и причины блокировок до и после изменения.",
  ],
  "jobs-to-be-done-discovery": [
    "Попроси человека вспомнить конкретный случай, когда ему понадобилась альтернатива привычному способу.",
    "Восстанови обстоятельства, желаемый прогресс и причины, по которым он менял или сохранял решение.",
    "Сопоставь эпизоды и сформулируй работу клиента словами, которые подтверждаются наблюдениями.",
  ],
  "okr-planning": [
    "Опиши качественную цель на период и людей или рабочий процесс, для которых важен результат.",
    "Выбери измеримые ключевые результаты с исходным и целевым значениями и сроком проверки.",
    "Сверь согласованность результатов с целью и договорись о ритме проверки прогресса.",
  ],
  "customer-journey-evidence-map": [
    "Выбери один сегмент, цель человека и границы путешествия.",
    "Отметь шаги, точки контакта, решения и барьеры по материалам исследования.",
    "Выдели критические провалы опыта и сформулируй вопросы там, где пока нет данных.",
  ],
  "moscow-prioritization": [
    "Уточни цель, срок и доступную ёмкость конкретного релиза.",
    "Пройдись по инициативам и согласуй категории Must, Should, Could и Won’t для этого периода.",
    "Проверь, помещается ли обязательный объём в ёмкость релиза с учётом зависимостей и рисков.",
  ],
  "in-depth-interviews": [
    "Определи исследовательский вопрос, критерии отбора участников и этику записи разговора.",
    "Подготовь открытые вопросы о конкретных эпизодах и проси уточнить действия, условия и последствия.",
    "Сгруппируй наблюдения по повторяющимся темам и зафиксируй пробелы или противоречия.",
  ],
  "service-blueprint": [
    "Определи один клиентский сценарий и запиши последовательность видимых шагов.",
    "Свяжи каждый шаг с действиями сотрудников, системами и процессами, которые обеспечивают результат.",
    "Отметь разрывы между слоями сервиса и выбери сбой, который команда может проверить первым.",
  ],
  "team-retrospective-experiment": [
    "Собери конкретные события прошедшего рабочего цикла и дай участникам время обдумать их.",
    "Сгруппируй наблюдения и помоги выбрать одно улучшение, на которое команда может повлиять.",
    "Сформулируй короткий эксперимент с владельцем и критерием на следующую ретроспективу.",
  ],
};

export function templateInstructions(template: PublicTemplate) {
  const section = templateSections[template.sections[0]];
  return {
    steps: methodSteps[template.slug] ?? section.steps,
    outcome: section.outcome,
  };
}

export function buildPublicTemplatePackage(template: PublicTemplate, url: string): SkillPackage {
  const { steps, outcome } = templateInstructions(template);
  const instructions = steps.map((step, index) => `${index + 1}. ${step}`).join("\n");
  return {
    id: crypto.randomUUID(),
    slug: template.slug,
    title: template.title,
    url,
    createdAt: new Date().toISOString(),
    target: "codex",
    mode: "template",
    pages: [],
    warnings: [],
    includeAgents: false,
    files: {
      "SKILL.md": [
        "---",
        `name: ${template.slug}`,
        `description: ${JSON.stringify(template.description)}`,
        "---",
        "",
        `# ${template.title}`,
        "",
        "## Когда применять",
        "",
        template.description,
        "",
        "## Порядок работы",
        "",
        instructions,
        "",
        "## Результат",
        "",
        outcome,
        "Укажи, на какие материалы опираются выводы и какие данные ещё нужны для проверки.",
        "",
      ].join("\n"),
      "references/sources.md": `# Источники\n\nШаблон Skills Toolkit: ${url}\n\nДобавьте материалы проекта и данные, на которых будут основаны выводы.\n`,
    },
  };
}
