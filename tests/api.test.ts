import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.ts";
import type { AddressInfo } from "node:net";

test("private MegaSkill package and download require paid access", async (context) => {
  const server = createApp().listen(0, "127.0.0.1");
  context.after(() => server.close());
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/product-skills`;

  for (const path of ["mega", "mega-download", "%6dega", "ultra-mega-skill", "lean-agile-mindset"]) {
    const response = await fetch(`${endpoint}/${path}`, {
      headers: { "Sec-Fetch-Site": "same-origin" },
    });
    assert.equal(response.status, 402, path);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("Content-Disposition"), null);
    assert.deepEqual(await response.json(), { error: "Мегаскилл доступен с Pro." });
  }

  const direct = await fetch(`${endpoint}/mega-download`);
  assert.equal(direct.status, 403);
  await direct.text();
});

test("API validates requests and generates a manual source package without network", async () => {
  const app = createApp();
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const bad = await fetch(url + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1" }),
    });
    assert.equal(bad.status, 400);
    const good = await fetch(url + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://example.org",
        topic: "Typography",
        manualText:
          "Use a clear hierarchy and a consistent spacing scale. Verify legibility on small screens and maintain enough contrast between text and background.",
        target: "claude",
      }),
    });
    assert.equal(good.status, 200);
    const pkg = await good.json();
    assert.equal(pkg.mode, "structured");
    assert.equal(pkg.pages[0].method, "manual");
    assert.match(pkg.files["SKILL.md"], /Typography/);
    const progress = await fetch(url + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
      body: JSON.stringify({
        url: "https://example.org",
        topic: "Typography",
        manualText: "Use a clear hierarchy and a spacing scale. Verify legibility on small screens and check contrast between text and background.",
      }),
    });
    assert.match(progress.headers.get("content-type") ?? "", /application\/x-ndjson/);
    const events = (await progress.text()).trim().split("\n").map((line) => JSON.parse(line));
    assert.deepEqual(events.slice(0, -1).map((event) => event.stage), ["selecting", "assembling"]);
    assert.equal(events.at(-1).type, "result");
    assert.match(events.at(-1).package.files["SKILL.md"], /Typography/);
    const unicode = await fetch(url + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://example.org",
        manualText: "я".repeat(45000),
      }),
    });
    assert.equal(
      unicode.status,
      200,
      "advertised character limit must support Russian text",
    );
    const missing = await fetch(url + "/api/unknown");
    assert.equal(missing.status, 404);
    const cross = await fetch(url + "/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: "{}",
    });
    assert.equal(cross.status, 403);
  } finally {
    server.close();
  }
});
