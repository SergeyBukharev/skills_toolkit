import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../server/app.ts";

test("device paths are only returned to the same-origin loopback UI", async () => {
  const fixture = JSON.stringify({
    scannedAt: "2026-11-28T12:00:00Z",
    skills: [{ name: "sample", scope: "Codex", path: "/test/SKILL.md" }],
  });
  const server = createApp(async () => fixture).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const port = (server.address() as AddressInfo).port;
  const get = (host: string, site?: string) =>
    new Promise<{ status?: number; body: string; cache?: string }>(
      (resolve, reject) => {
        const headers = {
          Host: host,
          ...(site ? { "Sec-Fetch-Site": site } : {}),
        };
        const req = request(
          {
            port,
            hostname: "127.0.0.1",
            path: "/api/installed-skills",
            headers,
          },
          (res) => {
            let body = "";
            res.setEncoding("utf8").on("data", (chunk) => {
              body += chunk;
            });
            res.on("end", () =>
              resolve({
                status: res.statusCode,
                body,
                cache: res.headers["cache-control"],
              }),
            );
          },
        );
        req.on("error", reject);
        req.end();
      },
    );
  try {
    const healthUrl = `http://127.0.0.1:${port}/api/health`;
    const health = await fetch(healthUrl);
    assert.equal(health.headers.get("x-toolkit-local"), "enabled");
    await health.json();
    const forwardedHealth = await fetch(healthUrl, {
      headers: { "X-Forwarded-Host": "workspace.example" },
    });
    assert.equal(forwardedHealth.headers.get("x-toolkit-local"), "disabled");
    await forwardedHealth.json();
    assert.equal((await get("workspace.example", "same-origin")).status, 403);
    assert.equal((await get("localhost", "cross-site")).status, 403);
    assert.equal((await get("localhost")).status, 403);
    assert.deepEqual(await get("localhost", "same-origin"), {
      status: 200,
      body: fixture,
      cache: "no-store",
    });
  } finally {
    server.close();
  }
});
