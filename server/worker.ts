import express from "express";
import { pathToFileURL } from "node:url";
import { createApp } from "./app.ts";

export function createWorkerApp() {
  const worker = express();
  const generator = createApp();
  worker.disable("x-powered-by");
  worker.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (
      (req.method === "GET" && req.path === "/api/health") ||
      (req.method === "POST" && req.path === "/api/generate")
    ) {
      generator(req, res, next);
      return;
    }
    res.status(404).json({ error: "Маршрут недоступен." });
  });
  return worker;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.WORKER_HOST || "127.0.0.1";
  const port = Number(process.env.WORKER_PORT ?? 4311);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("WORKER_PORT must be an integer between 1 and 65535.");

  const server = createWorkerApp().listen(port, host, () => {
    console.log(`Skills Toolkit worker: ${host}:${port}`);
  });
  function shutdown() {
    server.close((error) => {
      if (error) process.exitCode = 1;
    });
  }
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
