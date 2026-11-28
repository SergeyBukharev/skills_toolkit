import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicAddress, validateUrl } from "../server/safe-fetch.ts";
import { parsePage } from "../server/parser.ts";
import { research } from "../server/crawl.ts";
import { buildPackage, validateInput } from "../server/generator.ts";
import { packageFiles } from "../shared/package.ts";

test("blocks local, reserved and mapped addresses and unsafe URL forms", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.1.2",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "2001:db8::1",
  ])
    assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  for (const url of [
    "file:///etc/passwd",
    "http://localhost",
    "https://user:pass@example.org",
    "http://127.1",
    "http://example.org:9999",
  ])
    assert.throws(() => validateUrl(url));
});

const html =
  '<title>Design guide</title><nav>Ignore nav</nav><main><h1>Typography</h1><p>Use a clear hierarchy with readable type and enough contrast. Test the final design on a small screen.</p><h2>Spacing</h2><p>Apply a consistent spacing scale to related controls.</p><script>alert(1)</script><a href="/guide">Guide</a><a href="https://elsewhere.org">Other</a><a href="/file.pdf">PDF</a></main>';

test("extracts meaningful HTML and bounds crawl links to the same origin", () => {
  const page = parsePage(html, "https://example.org/");
  assert.equal(page.title, "Design guide");
  assert.deepEqual(page.headings, ["Typography", "Spacing"]);
  assert.ok(page.text.includes("clear hierarchy"));
  assert.ok(!page.text.includes("alert") && !page.text.includes("Ignore nav"));
  assert.deepEqual(
    page.links.map((x) => x.url),
    ["https://example.org/guide"],
  );
});

test("validates input and allows manual text while preserving an explicit source URL", () => {
  assert.throws(() => validateInput({ url: "not a URL", topic: "a" }));
  assert.throws(() => validateInput({ url: "https://example.org", depth: 99 }));
  assert.throws(() =>
    validateInput({ url: "https://example.org", manualText: "tiny" }),
  );
  const value = validateInput({
    url: "https://example.org",
    topic: "Типографика",
    depth: 3,
    target: "claude",
  });
  assert.equal(value.depth, 3);
  assert.equal(value.topic, "Типографика");
});

test("pasted text can produce a skill without a website or an invented URL", async () => {
  const input = validateInput({
    manualText:
      "A manually supplied source paragraph with enough information about typography and consistent spacing for the team.",
  });
  const result = await research(input, async () => {
    throw new Error("must not fetch");
  });
  const pkg = buildPackage(input, result);
  assert.equal(pkg.url, "");
  assert.equal(pkg.pages[0].method, "manual");
  assert.match(pkg.files["references/sources.md"], /вставленный текст/);
  assert.doesNotMatch(pkg.files["references/research.md"], /site:|https?:/);
});

test("crawl keeps partial results and marks manual input honestly", async () => {
  const input = validateInput({
    url: "https://example.org/",
    topic: "Design",
    depth: 3,
  });
  const result = await research(input, async (url) => {
    if (url.includes("guide")) throw new Error("Unavailable");
    return { html, url };
  });
  assert.equal(result.pages.length, 1);
  assert.equal(result.warnings.length, 1);
  const manual = await research(
    {
      ...input,
      manualText:
        "A manually supplied source paragraph with enough information about typography and spacing.",
    },
    async () => {
      throw new Error("must not fetch");
    },
  );
  assert.equal(manual.pages[0].method, "manual");
});

test("package contains real reference content, quoted YAML and platform-specific adapters", () => {
  const input = validateInput({
    url: "https://example.org",
    topic: 'Design: "guide"',
    focus: "Typography",
    target: "codex",
    depth: 1,
  });
  const pkg = buildPackage(input, {
    pages: [parsePage(html, input.url)],
    warnings: [],
  });
  assert.match(pkg.files["SKILL.md"], /^---\nname: [a-z0-9-]+\ndescription: "/);
  assert.match(pkg.files["references/sources.md"], /clear hierarchy/);
  assert.match(pkg.files["references/research.md"], /Typography/);
  assert.match(pkg.files["SKILL.md"], /references\/sources.md/);
  const codex = packageFiles(pkg, "codex");
  assert.ok(
    Object.keys(codex).some(
      (p) => p.startsWith(".agents/skills/") && p.endsWith("/SKILL.md"),
    ),
  );
  assert.ok(
    Object.keys(codex).some(
      (p) => p.startsWith(".codex/agents/") && p.endsWith(".toml"),
    ),
  );
  const claude = packageFiles(pkg, "claude");
  assert.ok(Object.keys(claude).some((p) => p.startsWith(".claude/skills/")));
  assert.ok(
    Object.keys(claude).some(
      (p) => p.startsWith(".claude/agents/") && p.endsWith(".md"),
    ),
  );
  pkg.files["SKILL.md"] = "edited text";
  assert.ok(
    Object.values(packageFiles(pkg, "generic")).includes("edited text"),
  );
});
