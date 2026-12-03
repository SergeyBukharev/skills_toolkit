import assert from "node:assert/strict";
import { test } from "node:test";
import { telegramProjectFiles } from "../shared/telegram-project.ts";
import { example } from "../src/lib/example.ts";

const settings = { name: " Навигатор ", purpose: " Помогай с навигацией ", welcome: "", language: "ru" as const };
const first = {
  ...example,
  slug: "design-principles",
  files: {
    "SKILL.md": "# Проверка навигации",
    "references/Примеры.md": "Сверь навигацию с задачей.",
    "../SKILL.md": "outside",
    "scripts/run.mjs": "throw 42",
    "References/ПРИМЕРЫ.md": "case duplicate",
  },
};

test("exports distinct editable skills, safe Markdown and only empty credential placeholders", () => {
  const files = telegramProjectFiles({ ...settings, skills: [first, { ...first, id: "second" }] });
  const config = JSON.parse(files["bot.json"]);
  assert.equal(config.name, "Навигатор");
  assert.equal(config.purpose, "Помогай с навигацией");
  assert.equal(config.skills.length, 2);
  assert.notEqual(config.skills[0].path, config.skills[1].path);
  assert.equal(files[config.skills[0].path], "# Проверка навигации");
  const parent = config.skills[0].path.replace("SKILL.md", "");
  assert.equal(files[parent + "references/Примеры.md"], "Сверь навигацию с задачей.");
  assert(!Object.keys(files).some(path => path.includes("..") || path.endsWith("run.mjs") || path.includes("ПРИМЕРЫ")));
  assert.match(files[".env.example"], /^TELEGRAM_BOT_TOKEN=$/m);
  assert.match(files[".env.example"], /^OPENAI_API_KEY=$/m);
  assert(!Object.hasOwn(files, ".env"));
});

test("a bot project requires a purpose and at least one usable SKILL.md", () => {
  assert.throws(() => telegramProjectFiles({ ...settings, purpose: " ", skills: [first] }));
  assert.throws(() => telegramProjectFiles({ ...settings, skills: [] }));
  assert.throws(() => telegramProjectFiles({ ...settings, skills: [{ ...first, files: {"SKILL.md": " "} }] }));
});
