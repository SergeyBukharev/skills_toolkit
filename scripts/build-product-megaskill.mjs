import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { posix } from "node:path";
import JSZip from "jszip";

const work = new URL("../.local/product-skills-work/", import.meta.url);
const dist = new URL("../.local/product-skills/", import.meta.url);
const slug = "lean-agile-mindset";
const skillFolder = new URL(`mega-skill/${slug}/`, dist);
const readJson = async (url) =>
  JSON.parse((await readFile(url, "utf8")).replace(/^\uFEFF/, ""));

async function readHierarchy() {
  const customPath = process.argv[2];
  const candidates = customPath
    ? [customPath]
    : [new URL("hierarchy.json", work), new URL("hierarchy.json", dist)];
  for (const path of candidates) {
    try {
      const hierarchy = await readJson(path);
      assert.ok(Array.isArray(hierarchy.sections), "Hierarchy must contain sections");
      return hierarchy;
    } catch (error) {
      if (customPath || error.code !== "ENOENT") throw error;
    }
  }
  return null;
}

const [{ entries, totals }, notes, suppliedHierarchy] = await Promise.all([
  readJson(new URL("catalog.json", dist)),
  readJson(new URL("notes.json", work)),
  readHierarchy(),
]);
assert.equal(entries.length, notes.length, "Catalog must cover every source note");

const noteByFile = new Map(notes.map((note) => [note.file, note]));
const entryBySlug = new Map(entries.map((entry) => [entry.slug, entry]));
const entryById = new Map();
for (const entry of entries) {
  assert.match(entry.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const note = noteByFile.get(entry.sourceNote);
  assert.ok(note, `Unknown source note: ${entry.sourceNote}`);
  entryById.set(note.id, entry);
}
assert.equal(entryBySlug.size, entries.length, "Duplicate method slugs");
assert.equal(entryById.size, notes.length, "Source notes must map one to one");

const rootEntry = entryBySlug.get(`${slug}-navigator`);
assert.ok(rootEntry, "Missing catalog navigator");
const rootNoteName = rootEntry.sourceNote;
const rootNote = noteByFile.get(rootNoteName);
assert.ok(rootNote, "Missing root note");

const rootPart = rootNote.text.split(/^# Все ссылки\s*$/m)[1] ?? "";
const normalize = (text) =>
  text.normalize("NFKC").trim().toLocaleLowerCase("ru");
const wikiNoteIds = new Map(
  notes.map((note) => [
    normalize(posix.basename(note.file.replace(/\.md$/i, ""))),
    note.id,
  ]),
);
function fallbackHierarchy() {
  const sections = [];
  const linkedIds = new Set();
  const unmatchedLinks = new Set();
  let branch;
  for (const line of rootPart.split(/\r?\n/)) {
    const section = line.match(/^##\s+(.+)$/);
    if (section) {
      branch = { title: section[1].trim(), groups: [{ title: "", ids: [] }] };
      sections.push(branch);
    }
    if (line.startsWith("**Сделал")) break;
    if (!branch) continue;
    for (const [, link] of line.matchAll(/(?<!!)\[\[([^\]|#]+)/g)) {
      const id = wikiNoteIds.get(normalize(link));
      if (id) {
        const ids = branch.groups[0].ids;
        if (!ids.includes(id)) ids.push(id);
        linkedIds.add(id);
      } else {
        unmatchedLinks.add(link.trim());
      }
    }
  }
  return {
    sections,
    unmatchedLinks: [...unmatchedLinks],
    unassignedIds: notes.filter(({ id }) => !linkedIds.has(id)).map(({ id }) => id),
  };
}

const hierarchy = suppliedHierarchy ?? fallbackHierarchy();
const escape = (value) => value.replace(/[\\[\]<>|]/g, "\\$&");
const methodLink = (entry, prefix = "") =>
  `[${escape(entry.title)}](${prefix}methods/${entry.slug}.md)`;
const reference = (entry) => `references/methods/${entry.slug}.md`;
const methodLine = (entry) =>
  `- ${methodLink(entry)} — ${entry.description}`;
const fromIds = (ids) =>
  [...new Set(ids ?? [])].map((id) => {
    assert.ok(entryById.has(id), `Unknown method in hierarchy: ${id}`);
    return entryById.get(id);
  });
const sorted = (items) => [...items].sort((a, b) => a.title.localeCompare(b.title, "ru"));
const categories = [...new Set(entries.flatMap((entry) => entry.categories))].sort(
  (a, b) => a.localeCompare(b, "ru"),
);

// Each route states what evidence should exist before the next method makes sense.
const routes = [
  {
    title: "Запросили фичу, но неясна задача пользователя",
    methods: ["xy-problem-clarification", "product-thinking-problem-frame", "jobs-to-be-done-discovery"],
    handoff: "Уточни исходную задачу и наблюдения. Если мотив и контекст всё ещё неизвестны, исследуй работу пользователя на конкретных эпизодах.",
    output: "Бриф с целевым участником, задачей, доказательствами и ближайшей проверкой.",
  },
  {
    title: "Нужно превратить интервью в проверяемые выводы",
    methods: ["in-depth-interviews", "fish-interview-synthesis", "customer-journey-evidence-map"],
    handoff: "Собери эпизоды и свяжи выводы с ответами. Строй CJM, когда нужен весь путь через каналы. Если вопрос касается последовательности действий в одной задаче, выбери Task Analysis из каталога.",
    output: "Размеченные свидетельства, противоречия и карта пути одного сегмента либо схема одной задачи.",
  },
  {
    title: "Команда застряла на одном варианте",
    methods: ["double-diamond-discover-deliver", "zwicky-morphological-analysis", "criteria-based-idea-vote"],
    handoff: "Подтверди постановку проблемы. Затем разложи варианты по независимым признакам; сравни осмысленные комбинации по критериям. Если мешает конфликт двух свойств, возьми ТРИЗ вместо комбинаторики.",
    output: "Несколько различимых вариантов и выбор одной гипотезы для проверки.",
  },
  {
    title: "Идея правдоподобна, но дорогая в разработке",
    methods: ["problem-solution-fit-canvas", "riskiest-assumption-test", "validation-board"],
    handoff: "Раздели уверенность в проблеме, ценности и выполнимости. Проверь самый рискованный тезис с порогом и сроком. После результата реши, оправдан ли MVP или достаточно ещё одного дешёвого теста.",
    output: "Журнал гипотез и решение: продолжить, изменить или остановить.",
  },
  {
    title: "Неясно, почему люди теряются в интерфейсе",
    methods: ["task-analysis-user-goal", "nielsen-usability-heuristics", "usability-testing"],
    handoff: "Определи задачу и признаки успеха. Эвристики помогут выделить места риска, а наблюдение за пользователями проверит, мешают ли они задаче. SUS уместен отдельно для общей воспринятой удобности.",
    output: "Сценарии теста и реестр барьеров с наблюдениями, приоритетом и проверкой правки.",
  },
  {
    title: "Есть цель, но нет надёжного способа измерять эффект",
    methods: ["goals-signals-metrics", "define-product-metrics", "gigo-input-quality-gate"],
    handoff: "От цели перейди к наблюдаемому поведению, определению события и знаменателю. Если качество входных данных не выдерживает проверки, зафиксируй пробел и измерь базовую линию до запуска эксперимента.",
    output: "Паспорт метрики, источник, охват, ограничители и условие доверия к измерению.",
  },
  {
    title: "Есть измеримая гипотеза и нужно отличить эффект от шума",
    methods: ["hadi-experiment-cycle", "ab-experiment", "data-informed-decisions"],
    handoff: "Оцени возможность рандомизации, трафик и риск. При недостаточном объёме используй разведочный тест и уточни границы вывода. Сопоставь результат с ограничителями и наблюдениями.",
    output: "План эксперимента и решение с размером эффекта, неопределённостью и рисками.",
  },
  {
    title: "Путь клиента ломается между командами или каналами",
    methods: ["customer-journey-evidence-map", "service-blueprint", "root-cause-analysis"],
    handoff: "Начни с эпизода и подтверждённого барьера. Нанеси передачу между ролями и невидимую работу; переходи к RCA, если есть данные о повторяющемся сбое, а не один случай.",
    output: "Карта передачи, проверяемая причина сбоя и изменение с владельцем.",
  },
  {
    title: "Нужно обосновать очередность бэклога и релиз",
    methods: ["impact-mapping", "user-story-mapping", "moscow-prioritization"],
    handoff: "Свяжи действия с целью. Нарежь работу вертикальными срезами, сохраняющими полезный сценарий. Если сравниваются крупные инициативы со стоимостью задержки, возьми WSJF и оцени качество входов.",
    output: "Очередь с привязкой к продуктовой цели и объяснённой границей первого релиза.",
  },
  {
    title: "Поставка буксует, хотя все команды заняты",
    methods: ["value-stream-mapping", "theory-of-constraints-flow", "wip-limits"],
    handoff: "Замерь время обработки и ожидания на фактическом потоке. Работай с ограничением и пробуй небольшое изменение WIP. Scrum полезен для проверки инкремента циклом, XP для инженерной обратной связи.",
    output: "Карта потока, ограничение, пилот и замер влияния на весь поток.",
  },
  {
    title: "Команде трудно договариваться и доводить улучшения",
    methods: ["team-canvas", "facilitation-tool-selection", "team-retrospective-experiment"],
    handoff: "Согласуй роль, цель и право принятия решения. Выбирай формат встречи под конкретную работу. Установи владельца одного небольшого улучшения и вернись к измерению.",
    output: "Явные рабочие договорённости и одно действие со сроком проверки.",
  },
  {
    title: "Разные продукты теряют единство интерфейса и текста",
    methods: ["design-brand-system", "atomic-design-components", "ui-kit-audit"],
    handoff: "Начни с повторяемого экрана, компонентов и разрывов между кодом и макетами. Добавляй только нужные киты: типографику, палитру, редактуру текста или сценарии проверки.",
    output: "Карта повторяемых компонентов, проблемы согласованности и план пилота с доступностью.",
  },
  {
    title: "Нужно оценить крупное изменение или направление роста",
    methods: ["vision-mission-values", "ansoff-growth-matrix", "business-model-innovation"],
    handoff: "Зафиксируй ограничения и альтернативы. Сравни типы роста и проверь изменения ценности и экономики отдельным пилотом. Для операционного изменения вместо этого смотри Digital Transformation Framework и Kaizen.",
    output: "Сравнение направлений, рисков, необходимых свидетельств и шаг пилота.",
  },
];

const methodFiles = {};

for (const entry of entries) {
  const base = new URL(`skills/${entry.slug}/`, dist);
  const [skill, sources] = await Promise.all([
    readFile(new URL("SKILL.md", base), "utf8"),
    readFile(new URL("references/sources.md", base), "utf8"),
  ]);
  const body = skill.replace(/^---\r?\n[\s\S]+?\r?\n---\r?\n+/, "");
  const end = body.search(/^## Источники\s*$/m);
  assert.ok(end > 0, `Missing sources section in ${entry.slug}`);
  assert.match(body, /^## Как работать\s*$/m);
  assert.match(body, /^## Что вернуть\s*$/m);
  assert.match(body, /^## Проверка\s*$/m);
  methodFiles[reference(entry)] =
    body.slice(0, end).trimEnd() +
    "\n\n" +
    sources.trim().replace(/^# Источники\s*$/m, "## Источники и пределы исследования") +
    "\n";
}

const description = "Выбирай и применяй продуктовые методы по наблюдаемому сигналу: исследование, проверка гипотез, UX, развитие продукта, бэклог, поставка, организация и командная работа. Используй, когда нужен конкретный метод или связка методов с условиями перехода.";

const files = {};
files["SKILL.md"] = `---
name: ${slug}
description: ${JSON.stringify(description)}
---

# Lean Agile Mindset

От вопроса о продукте перейди к методу, выполни его по исходным данным и верни артефакт, который помогает принять решение. Внутри — ${entries.length} процедур по заметкам коллекции.

## Выбор подхода

1. Назови решение, которое предстоит принять, и какой факт способен его изменить. Зафиксируй доступные данные, стадию продукта, участников, срок и ограничения.
2. Если метод назван в запросе, найди его в [каталоге методов](references/method-index.md). В остальных случаях выбери [маршрут по сигналу задачи](references/decision-routes.md). Для навигации по устройству исходной базы используй [карту разделов](references/root-hierarchy.md).
3. Открой только процедуру выбранного метода. Перейди к следующему, когда первый дал необходимый для него вход и неопределённость ещё влияет на решение.
4. Применяй шаги к фактам пользователя. При нехватке сведений укажи недостающий вход, допустимое допущение и ближайшую проверку.
5. Верни артефакт метода, свидетельства, ограничения и решение о следующем шаге. Если просили лишь подобрать метод, назови маршрут и основание выбора.

## Контроль решения

- Различай наблюдение, интерпретацию и решение. Оцени уверенность по качеству свидетельств и цене ошибки.
- Проверяй соответствие результата задаче: аудит выявляет риски, опрос описывает восприятие, эксперимент оценивает гипотезу в заданных условиях.
- Работай по основному методу и при необходимости добавляй один следующий. Расширяй цепочку, если пользователь просит спланировать весь цикл.
- Учитывай обратимость. Для дорогостоящих или трудно обратимых решений начни с проверки главного допущения на ограниченном пилоте.
- Документируй происхождение и версию критериев. Если заметка даёт лишь общий принцип, используй процедуру как прикладную интерпретацию.

Сведения об источниках находятся в конце процедуры. Для сверки внешних ссылок используй уже проверенные материалы. При необходимости дополнительного исследования соблюдай лимит не более шести страниц на исходную заметку.
`;

files["references/decision-routes.md"] = [
  "# Маршруты по сигналу задачи",
  "Начни с первого метода, который даёт нужный вход. Методы в цепочке — варианты продолжения по результату предыдущего шага.",
  ...routes.flatMap(({ title, methods, handoff, output }) => [
    `## ${title}`,
    methods.map((name) => {
      const entry = entryBySlug.get(name);
      assert.ok(entry, `Missing method in route: ${name}`);
      return methodLink(entry);
    }).join(" → "),
    handoff,
    `Результат: ${output}`,
  ]),
].join("\n\n") + "\n";

files["references/method-index.md"] = [
  "# Каталог методов",
  `${entries.length} процедур, сгруппированных по категориям заметок. Метод может быть в нескольких категориях. Полный перечень источников находится внутри процедур.`,
  ...categories.flatMap((category) => [
    `## ${category}`,
    sorted(entries.filter((entry) => entry.categories.includes(category)))
      .map(methodLine).join("\n"),
  ]),
].join("\n\n") + "\n";

const treeEntry = (node, indent) => {
  const id = typeof node === "number" ? node : node.id ?? node.noteId;
  const entry = entryById.get(id);
  const children = typeof node === "object" ? node.children ?? [] : [];
  const label = entry ? methodLink(entry) : node.title ? escape(node.title) : "";
  if (!label) {
    return children.map((child) => treeEntry(child, indent)).filter(Boolean).join("\n");
  }
  return [
    `${"  ".repeat(indent)}- ${label}`,
    ...children.map((child) => treeEntry(child, indent + 1)).filter(Boolean),
  ].join("\n");
};

files["references/root-hierarchy.md"] = [
  "# Карта исходной базы",
  `Ветки связаны с навигацией заметки «${rootNoteName}». Категории отдельных методов доступны в [каталоге](method-index.md).`,
  ...hierarchy.sections.flatMap(({ title, groups, tree }) => [
    `## ${title}`,
    ...(Array.isArray(tree) && tree.length
      ? [tree.map((node) => treeEntry(node, 0)).filter(Boolean).join("\n")]
      : (groups ?? []).flatMap(({ title: group, ids }) => [
          ...(group ? [`### ${group}`] : []),
          fromIds(ids).map((entry) => `- ${methodLink(entry)}`).join("\n"),
        ])),
  ]),
  ...(hierarchy.unassignedIds?.length ? [
    "## Дополнительные заметки вне веток корневой карты",
    sorted(fromIds(hierarchy.unassignedIds)).map((entry) => `- ${methodLink(entry)}`).join("\n"),
  ] : []),
  ...(hierarchy.unmatchedLinks?.length ? [
    "## Упомянутые в карте темы без отдельной заметки",
    hierarchy.unmatchedLinks.map((name) => `- ${escape(name)}`).join("\n"),
  ] : []),
].filter(Boolean).join("\n\n") + "\n";

const readme = `# Lean Agile Mindset

В архиве одна папка скилла \`${slug}/\`. В ней есть инструкции, маршруты и каталог из ${entries.length} процедур, включая источники.

## Установка

1. Распакуйте архив. Скопируйте папку \`${slug}/\` целиком, вместе с \`references/\`.
2. Для Codex положите её в \`.agents/skills/\` в корне проекта или \`~/.agents/skills/\` для личной установки. Вызов: \`$${slug}\`.
3. Для Claude Code используйте \`.claude/skills/\` или \`~/.claude/skills/\`. Вызов: \`/${slug}\`.
4. Откройте проект заново, если клиент пока не видит скилл. Для проверки попросите агента выбрать метод для конкретной продуктовой задачи и вернуть первый артефакт.

## Источники

Изучены заметки: ${entries.length}. Проверено внешних адресов: ${totals.checked}. Сведения о доступности и вкладе источников находятся в файлах процедур.
`;

Object.assign(files, methodFiles);

// Test every bundled link and every note before writing selectable artifacts.
for (const [file, contents] of Object.entries(files)) {
  for (const [, href] of contents.matchAll(/(?<!!)\]\(([^)]+)\)/g)) {
    if (/^(?:[a-z][a-z\d+.-]*:|#)/i.test(href)) continue;
    const target = posix.normalize(posix.join(posix.dirname(file), href.split("#")[0]));
    assert.ok(Object.hasOwn(files, target), `Unresolved link: ${file} → ${target}`);
  }
}
for (const entry of entries) {
  assert.ok(files[reference(entry)], `Missing procedure: ${entry.slug}`);
  assert.ok(
    files["references/method-index.md"].includes(`(methods/${entry.slug}.md)`),
    `Unindexed procedure: ${entry.slug}`,
  );
}

await mkdir(new URL("references/methods/", skillFolder), { recursive: true });
await Promise.all(Object.entries(files).map(([file, contents]) =>
  writeFile(new URL(file, skillFolder), contents)));

const zip = new JSZip();
for (const [file, contents] of Object.entries(files)) {
  zip.file(`${slug}/${file}`, contents);
}
zip.file("README.md", readme);
const bundle = {
  id: `product-mega:${slug}`,
  slug,
  title: "Lean Agile Mindset",
  mode: "template",
  createdAt: new Date().toISOString(),
  url: "",
  sourceNote: rootNoteName,
  target: "codex",
  includeAgents: false,
  pages: [],
  warnings: [],
  files,
};

const indexed = new Set();
const ultraIndex = hierarchy.sections.flatMap(({ title, groups }) => {
  const methods = fromIds(groups?.flatMap(({ ids }) => ids) ?? []);
  for (const method of methods) indexed.add(method.slug);
  return [`### ${title}`, methods.map((entry) => `- [${escape(entry.title)}](#${entry.slug})`).join("\n")];
});
const outsideIndex = entries.filter(({ slug }) => !indexed.has(slug));
const ultraBody = [
  "# UltraMegaSkill",
  `Единый Markdown с ${entries.length} процедурами. Начни с оглавления, прочитай подходящий раздел и верни свидетельства, ограничения и следующий шаг.`,
  "Для Codex или Claude Code используй файл как `SKILL.md` в папке `ultra-mega-skill`. Для других агентов можно передать Markdown как контекст задачи.",
  "## Категории",
  ...ultraIndex,
  ...(outsideIndex.length ? [
    "### Оглавление и дополнительные методы",
    outsideIndex.map((entry) => `- [${escape(entry.title)}](#${entry.slug})`).join("\n"),
  ] : []),
  ...entries.flatMap((entry) => [
    `## ${entry.slug}`,
    methodFiles[reference(entry)]
      .replace(/^# ([^\r\n]+)\r?\n+/, "**$1**\n\n")
      .replace(/^(#{2,5}) /gm, "$1# ")
      .trimEnd(),
  ]),
].join("\n\n");
const ultra = `---
name: ultra-mega-skill
description: ${JSON.stringify(description)}
---

${ultraBody}
`;

await Promise.all([
  writeFile(new URL("mega-package.json", dist), JSON.stringify(bundle)),
  writeFile(new URL("UltraMegaSkill.md", dist), ultra),
  zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }).then(
    (archive) => writeFile(new URL(`${slug}-skill.zip`, dist), archive),
  ),
]);
console.log(JSON.stringify({
  skill: slug,
  procedures: entries.length,
  routes: routes.length,
  sections: hierarchy.sections.length,
  files: Object.keys(files).length,
  hierarchy: suppliedHierarchy ? "data" : "root note",
}));
