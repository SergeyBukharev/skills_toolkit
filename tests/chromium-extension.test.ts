import assert from "node:assert/strict";
import test from "node:test";
import { cleanSourceAddress } from "../extension/capture.ts";
import { buildTabSkill } from "../extension/skill.ts";

test("extension exports use a cleaned web address only when selected", () => {
  const address = "https://username:password@example.com/reference?token=hidden#fragment";
  const text = "## Navigation\n\nReview the site menu against this reference. Check the headings and record which step needs more context.";
  const draft = {
    source: { url: address, title: "Navigation reference", text },
    text,
    title: "Navigation review",
    focus: "Review interface navigation",
    target: "codex" as const,
    fallbackTitle: "Skill from text",
  };

  assert.equal(cleanSourceAddress("chrome://settings"), "");
  assert.equal(cleanSourceAddress(address), "https://example.com/reference");

  const withSource = buildTabSkill({ ...draft, includeSource: true });
  assert.equal(withSource.url, "https://example.com/reference");
  assert.match(withSource.files["references/sources.md"], /example\.com\/reference/);
  assert.doesNotMatch(JSON.stringify(withSource), /username:password|token=hidden|#fragment/);

  const withoutSource = buildTabSkill({ ...draft, includeSource: false });
  assert.equal(withoutSource.url, "");
  assert.match(withoutSource.files["references/sources.md"], /Navigation/);
  assert.doesNotMatch(JSON.stringify(withoutSource), /example\.com/);
});
