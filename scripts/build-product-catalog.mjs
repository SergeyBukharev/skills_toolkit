import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";

const work = new URL("../.local/product-skills-work/", import.meta.url);
const dist = new URL("../.local/product-skills/", import.meta.url);
const read = async (name) =>
  JSON.parse(
    (await readFile(new URL(name, work), "utf8")).replace(/^\uFEFF/, ""),
  );
const notes = await read("notes.json");
const authored = (
  await Promise.all(
    [1, 41, 81, 121].map((lo) => read(`authored-${lo}-${lo + 39}.json`)),
  )
).flat();
const evidence = await read("research.json");
const hierarchy = await read("hierarchy.json");
const byId = new Map(authored.map((value) => [value.id, value]));
assert.equal(notes.length, authored.length, "Each note needs a skill");
assert.equal(byId.size, authored.length, "Skill IDs must be unique");
assert.equal(
  new Set(authored.map((value) => value.slug)).size,
  authored.length,
  "Slugs must be unique",
);
const createdAt = new Date().toISOString();

const stripPrefix = (value) =>
  value.replace(/^\d+\s+/, "").replace(/\.md$/i, "");
const aliases = new Map([
  ["Agile Backlog Managment", "Agile Backlog Management"],
  ["Job Strories", "Job Stories"],
  [
    "Методика слома стереотипа Жана-Мари Дpю",
    "Методика слома стереотипа Жана-Мари Дрю",
  ],
  [
    "Прототипирование (low и hight-fidelity)",
    "Прототипирование (low- и high-fidelity)",
  ],
  ["продуктовая персона", "Продуктовая персона"],
  ["impact mapping", "Impact Mapping"],
]);
const status = {
  read: "Изучено",
  context: "Изучено как контекст",
  unavailable: "Не удалось прочитать",
};
const entries = [];
const zip = new JSZip();
const totals = {
  notes: notes.length,
  linked: 0,
  checked: 0,
  read: 0,
  context: 0,
  unavailable: 0,
  max: 0,
};
await mkdir(new URL("packages/", dist), { recursive: true });

function attribute(note, key) {
  const header = note.text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return header?.[1]
    .split(/\r?\n/)
    .find((line) => line.startsWith(`${key}:`))
    ?.slice(key.length + 1)
    .trim();
}

for (const note of notes) {
  const item = byId.get(note.id);
  assert.ok(item, `Missing skill for note ${note.id}`);
  const { slug, description, steps, output, check, caveat } = item;
  assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(
    slug.length <= 64 && description.length > 20 && description.length <= 1024,
  );
  assert.ok(
    steps.length >= 3 &&
      steps.length <= 5 &&
      steps.every((s) => s.trim().length > 15),
  );
  assert.ok(output.trim() && check.trim());

  const originalTitle = stripPrefix(note.file);
  const title = aliases.get(originalTitle) || originalTitle;
  const sourceNote = note.file;
  const categories = (attribute(note, "Категория") || "Навигация по базе")
    .split(/\s*\/\s*/)
    .filter(Boolean);
  const useContext = attribute(note, "Где применяется");
  const borrowed = evidence.rows[note.id] || [];
  assert.equal(
    borrowed.length,
    note.urls.length,
    `Missing URL results for ${title}`,
  );
  const refs = [
    ...note.urls.map((url, index) => ({
      url,
      status: borrowed[index][0],
      summary: borrowed[index][1],
    })),
    ...(evidence.additional[note.id] || []),
  ];
  assert.ok(refs.length <= 6, `Research page limit exceeded for ${title}`);
  if (refs.length) totals.linked++;
  totals.checked += refs.length;
  totals.max = Math.max(totals.max, refs.length);
  for (const ref of refs) {
    assert.match(ref.url, /^https?:\/\//);
    assert.ok(Object.hasOwn(status, ref.status) && ref.summary);
    totals[ref.status]++;
  }

  const links = [
    ...new Set(
      [...note.text.matchAll(/(?<!\!)\[\[([^\]|#]+)/g)].map((match) =>
        match[1].trim(),
      ),
    ),
  ].filter((link) => !link.startsWith("10 LEAN AGILE MINDSET"));
  const references =
    [
      "# Источники",
      `Исходная заметка: \`${sourceNote}\`.`,
      `Категории: ${categories.join(", ")}.`,
      ...(useContext ? [`Где применяется по заметке: ${useContext}.`] : []),
      ...(links.length
        ? [
            "## Связи внутри базы",
            links
              .slice(0, 6)
              .map((link) => `- ${stripPrefix(link)}`)
              .join("\n"),
            ...(links.length > 6
              ? ["Остальные связи см. в исходной заметке."]
              : []),
          ]
        : []),
      "## Исследование ссылок",
      ...(refs.length
        ? [
            `Проверено адресов: ${refs.length}. Лимит — 6 страниц на заметку. По ссылкам со страниц обход не продолжался.`,
            ...refs.map(
              (source) =>
                `- ${status[source.status]}: <${source.url}> — ${source.summary}`,
            ),
          ]
        : [
            "Внешних страниц для этой заметки не требовалось. Скилл основан на содержании заметки и представляет практическую интерпретацию.",
          ]),
      ...(caveat ? ["## Границы интерпретации", caveat] : []),
    ].join("\n\n") + "\n";

  const skill =
    [
      `---\nname: ${slug}\ndescription: ${JSON.stringify(description)}\n---`,
      `# ${title}`,
      `## Когда применять\n\n${description}`,
      `## Как работать\n\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`,
      `## Что вернуть\n\n${output}`,
      `## Проверка\n\n${check}`,
      ...(caveat ? [`## Ограничение\n\n${caveat}`] : []),
      "## Источники\n\nПри необходимости сверки прочитай [заметку об источниках](references/sources.md).",
    ].join("\n\n") + "\n";
  const files = { "SKILL.md": skill, "references/sources.md": references };
  const pkg = {
    id: `product-template:${slug}`,
    slug,
    title,
    url: "",
    sourceNote,
    createdAt,
    mode: "template",
    target: "codex",
    includeAgents: false,
    pages: [],
    warnings: [],
    files,
  };
  await mkdir(new URL(`skills/${slug}/references/`, dist), { recursive: true });
  await Promise.all(
    Object.entries(files).map(([file, contents]) =>
      writeFile(new URL(`skills/${slug}/${file}`, dist), contents),
    ),
  );
  await writeFile(new URL(`packages/${slug}.json`, dist), JSON.stringify(pkg));
  for (const [file, contents] of Object.entries(files))
    zip.file(`skills/${slug}/${file}`, contents);
  entries.push({
    id: note.id,
    slug,
    title,
    categories,
    description,
    sourceNote,
  });
}

const byNote = new Map(entries.map((entry) => [entry.id, entry]));
const hierarchyIds = new Set(
  hierarchy.sections.flatMap((section) =>
    section.groups.flatMap((group) => group.ids),
  ),
);
assert.equal(hierarchy.sections.length, 8);
assert.equal(
  hierarchyIds.size + hierarchy.unassignedIds.length,
  entries.length - 1,
);
const linkedEntry = (entry) =>
  `[${entry.title}](skills/${entry.slug}/SKILL.md)`;
function treeLines(branches, level = 0) {
  return branches.flatMap((branch) => {
    const entry = byNote.get(branch.id);
    const row = entry
      ? linkedEntry(entry)
      : `${branch.title} (нет заметки в наборе)`;
    return [
      `${"  ".repeat(level)}- ${row}`,
      ...treeLines(branch.children, level + 1),
    ];
  });
}
const index =
  [
    "# Инструменты продуктового мышления",
    `Скиллов: ${entries.length}. Один скилл соответствует одному исходному Markdown.`,
    `Скилл для навигации: ${linkedEntry(byNote.get(1))}.`,
    ...hierarchy.sections.flatMap((section) => [
      `## ${section.title}`,
      ...(section.description ? [section.description] : []),
      treeLines(section.tree).join("\n"),
    ]),
    ...(hierarchy.unassignedIds.length
      ? [
          "## Дополнительные заметки",
          hierarchy.unassignedIds
            .map((id) => `- ${linkedEntry(byNote.get(id))}`)
            .join("\n"),
        ]
      : []),
  ].join("\n\n") + "\n";
const readme = `# Скиллы по продуктовому мышлению

Откройте [каталог](Каталог.md) и выберите подходящий метод. Каждый скилл — отдельная папка в skills/ с SKILL.md и референсами. Проверьте инструкции перед установкой.

- Codex: перенесите выбранную папку целиком в .agents/skills/ в корне проекта. Для личной установки используйте ~/.agents/skills/.
- Claude Code: перенесите выбранную папку целиком в .claude/skills/ в корне проекта. Для личной установки используйте ~/.claude/skills/.
- В других агентах используйте папку скилла согласно документации клиента.

## Заметки и источники

Прочитано исходных заметок: ${totals.notes}. Проверено внешних адресов: ${totals.checked}. Из них использованы как содержание: ${totals.read}, как контекст: ${totals.context}, недоступны: ${totals.unavailable}. Максимум проверенных страниц на одну заметку: ${totals.max} из 6 разрешённых. Ссылки на источники и ограничения исследования указаны в references/sources.md каждого скилла.
`;
zip.file("README.md", readme);
zip.file("Каталог.md", index);
await Promise.all([
  writeFile(
    new URL("catalog.json", dist),
    JSON.stringify({ entries, totals, ...hierarchy }),
  ),
  writeFile(new URL("Каталог.md", dist), index),
  writeFile(new URL("README.md", dist), readme),
  zip
    .generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
    .then((buffer) =>
      writeFile(new URL("product-thinking-skills.zip", dist), buffer),
    ),
]);
console.log(JSON.stringify(totals));
