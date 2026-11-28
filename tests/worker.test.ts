import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createWorkerApp } from "../server/worker.ts";

test("private worker accepts only health and generation, preserving the NDJSON contract", async (context) => {
  const savedProvider = process.env.AI_API_KEY;
  delete process.env.AI_API_KEY;
  context.after(() => {
    if (savedProvider !== undefined) process.env.AI_API_KEY = savedProvider;
  });

  const server = createWorkerApp().listen(0, "127.0.0.1");
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const health = await fetch(origin + "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("cache-control"), "no-store");
  assert.deepEqual(await health.json(), { ok: true, mode: "structured" });

  for (const path of ["/", "/api/installed-skills", "/api/product-skills", "/api/generate"]) {
    const blocked = await fetch(origin + path, {
      headers: { "Sec-Fetch-Site": "same-origin" },
    });
    assert.equal(blocked.status, 404, path);
    assert.equal(blocked.headers.get("cache-control"), "no-store");
    await blocked.text();
  }

  const generated = await fetch(origin + "/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({
      topic: "Worker smoke test",
      manualText: "Record each observation and communicate it clearly to the team. Keep the research source next to the resulting instructions for future verification.",
    }),
  });
  assert.equal(generated.status, 200);
  assert.equal(generated.headers.get("cache-control"), "no-store");
  assert.match(generated.headers.get("content-type") ?? "", /application\/x-ndjson/);
  const events = (await generated.text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(events.slice(0, -1).map((event) => event.stage), ["selecting", "assembling"]);
  assert.equal(events.at(-1)?.type, "result");
  assert.match(events.at(-1)?.package.files["SKILL.md"], /Worker smoke test/);
});
