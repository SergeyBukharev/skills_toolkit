import { test } from "node:test";
import assert from "node:assert/strict";
import { generateInBrowser } from "../src/lib/browser-source.ts";
import type { GenerationStage } from "../shared/generation-progress.ts";

const html = `<!DOCTYPE html><title>Navigation patterns</title><main><h1>Tabs</h1><p>Use tabs for sibling destinations that share the same hierarchy and preserve the selected destination for the user.</p><a href="/details">Read details</a><script>alert('skip')</script></main>`;

test("static generation reads public HTML without credentials and parses only site content", async () => {
  const response = new Response(html, {
    headers: { "content-type": "text/html" },
  });
  const request: typeof fetch = async (url, options) => {
    assert.equal(String(url), "https://example.org/");
    assert.equal(options?.credentials, "omit");
    assert.equal(options?.redirect, "error");
    return response;
  };
  const pkg = await generateInBrowser(
    { url: "https://example.org/", depth: 1 },
    new AbortController().signal,
    request,
  );
  assert.equal(pkg.title, "Navigation patterns");
  assert.equal(pkg.pages[0].method, "html");
  assert.match(
    pkg.files["references/sources.md"],
    /preserve the selected destination/,
  );
  assert.doesNotMatch(pkg.files["references/sources.md"], /alert\('skip'\)/);
});

test("browser CORS failure explains paste fallback and pasted notes do not use the network", async () => {
  const input = { url: "https://example.org/" };
  const stages: GenerationStage[] = [];
  let requests = 0;
  const request: typeof fetch = async () => {
    requests++;
    throw new TypeError("Failed to fetch");
  };
  const signal = new AbortController().signal;
  await assert.rejects(
    generateInBrowser(input, signal, request, (stage) => stages.push(stage)),
    /вставьте текст страницы/i,
  );
  const pkg = await generateInBrowser(
    {
      ...input,
      manualText:
        "The design library notes record how navigation and hierarchy should be applied consistently on narrow screens.",
    },
    signal,
    request,
  );
  assert.equal(pkg.pages[0].method, "manual");
  assert.deepEqual(stages, ["reading", "reconnecting", "reading"]);
  assert.equal(requests, 2);
  assert.match(pkg.files["references/sources.md"], /navigation and hierarchy/);
});
