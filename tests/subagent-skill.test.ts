import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPackage, validateInput } from "../shared/generator.ts";
import { packageFiles } from "../shared/package.ts";
import type { ResearchResult } from "../shared/types.ts";
import { enhancePackage } from "../server/ai.ts";

const url = "https://example.com/guide";
const result: ResearchResult = {
  pages: [
    {
      url,
      title: "Component guide",
      description: "",
      headings: ["Variants"],
      paragraphs: ["Each component variant needs a documented purpose."],
      text: "Each component variant needs a documented purpose.",
      links: [],
      method: "manual",
    },
  ],
  warnings: [],
};

test("dedicated Claude reviewer exports one agent and preloads a role skill", () => {
  const input = validateInput({
    url,
    subagentRole: "reviewer",
    subagentTask: "  Проверь связность примеров с выводами.  ",
    includeAgents: false,
  });
  assert.equal(input.subagentRole, "reviewer");
  assert.equal(input.subagentTask, "Проверь связность примеров с выводами.");

  const pkg = buildPackage(input, result);
  assert.equal(pkg.subagentRole, "reviewer");
  assert.ok(pkg.slug.endsWith("-reviewer"));
  assert.match(pkg.files["SKILL.md"], /Ревьюер/);
  assert.match(pkg.files["SKILL.md"], /Проверь связность примеров с выводами/);
  assert.doesNotMatch(pkg.files["SKILL.md"], /Делегирование/);
  const files = packageFiles(pkg, "claude");
  const agents = Object.keys(files).filter((path) =>
    path.startsWith(".claude/agents/"),
  );
  assert.deepEqual(agents, [`.claude/agents/${pkg.slug}-agent.md`]);
  assert.match(files[agents[0]], new RegExp(`skills:\\n  - ${pkg.slug}\\n`));
  assert.match(files[agents[0]], /tools: Read, Grep, Glob\n/);
  assert.equal(
    files[`.claude/skills/${pkg.slug}/SKILL.md`],
    pkg.files["SKILL.md"],
  );
  assert.match(files["README.md"], /\/agents/);
  assert.match(files["README.md"], /preload-skills-into-subagents/);
});

test("dedicated Codex researcher uses a repository-relative skill path", () => {
  const pkg = buildPackage(
    validateInput({ url, subagentRole: "researcher" }),
    result,
  );
  const files = packageFiles(pkg, "codex");
  const agents = Object.keys(files).filter((path) =>
    path.startsWith(".codex/agents/"),
  );
  assert.deepEqual(agents, [`.codex/agents/${pkg.slug}-agent.toml`]);
  assert.ok(files[agents[0]].includes(`.agents/skills/${pkg.slug}/SKILL.md`));
  assert.match(files[agents[0]], /developer_instructions/);
  assert.doesNotMatch(files[agents[0]], /\[\[skills\.config\]\]/);
  assert.match(files["README.md"], /наследу/);
  assert.ok(files["README.md"].includes(`${pkg.slug}-agent`));
  assert.match(files["README.md"], /\$component-guide-researcher/);
});

test("subagent parameters reject unknown roles, orphaned tasks and oversized text", () => {
  assert.throws(
    () => validateInput({ url, subagentRole: "unknown" }),
    /Роль субагента/,
  );
  assert.throws(
    () => validateInput({ url, subagentTask: "Проверь выводы" }),
    /роль субагента/,
  );
  assert.throws(
    () =>
      validateInput({
        url,
        subagentRole: "reviewer",
        subagentTask: "a".repeat(1501),
      }),
    /1500/,
  );
});

test("AI enhancement preserves the dedicated role and its user-supplied task", async (t) => {
  const originalKey = process.env.AI_API_KEY;
  process.env.AI_API_KEY = "test-only";
  t.after(() => {
    if (originalKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = originalKey;
  });
  const input = validateInput({
    url,
    subagentRole: "reviewer",
    subagentTask: "Сверь каждый пример с источником.",
  });
  const pkg = buildPackage(input, result);
  const notes =
    "# Проверка вариантов\n\nСопоставь заявленное назначение варианта с исходным фрагментом. Обозначь примеры без достаточного подтверждения.";
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: notes } }],
        }),
      ),
  );

  const enhanced = await enhancePackage(pkg, input);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(enhanced.mode, "ai");
  assert.ok(enhanced.files["SKILL.md"].startsWith(pkg.files["SKILL.md"]));
  assert.match(enhanced.files["SKILL.md"], /references\/ai-notes\.md/);
  assert.equal(enhanced.files["references/ai-notes.md"], notes + "\n");
});
