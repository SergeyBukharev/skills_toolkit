import express from "express";
import { readFile } from "node:fs/promises";
import { validateInput, buildPackage } from "./generator.ts";
import { research } from "./crawl.ts";
import { enhancePackage } from "./ai.ts";
import { progressMediaType, type GenerationEvent, type GenerationStage } from "../shared/generation-progress.ts";

const inventoryFile = new URL(
  "../.local/installed-skills.json",
  import.meta.url,
);
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const localAddresses = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const catalogFolder = new URL("../.local/product-skills/", import.meta.url);

function localFeatures(req: express.Request) {
  return process.env.LOCAL_FEATURES !== "false" &&
    localAddresses.has(req.socket.remoteAddress ?? "") &&
    localHost.test(req.get("host") ?? "") &&
    !req.get("forwarded") &&
    !req.get("x-forwarded-for") &&
    !req.get("x-forwarded-host");
}

const localRequest: express.RequestHandler = (req, res, next) => {
  if (!localFeatures(req) || req.get("sec-fetch-site") !== "same-origin") {
    res.sendStatus(403);
    return;
  }
  next();
};

export function createApp(
  readInventory = () => readFile(inventoryFile, "utf8"),
) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use("/api", (req, res, next) => {
    if (
      req.headers.origin &&
      req.headers.origin !== `${req.protocol}://${req.get("host")}`
    ) {
      res
        .status(403)
        .json({ error: "Запрос разрешён только из интерфейса приложения." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "320kb" }));
  let active = 0;
  app.get("/api/health", (req, res) =>
    res.setHeader("X-Toolkit-Local", localFeatures(req) ? "enabled" : "disabled")
      .json({ ok: true, mode: process.env.AI_API_KEY ? "ai" : "structured" }),
  );
  app.get("/api/installed-skills", localRequest, async (_req, res) => {
    try {
      res.type("json").send(await readInventory());
    } catch {
      res.status(404).json({ error: "Локальный список не найден." });
    }
  });
  app.get("/api/product-skills", localRequest, async (_req, res) => {
    try {
      res
        .type("json")
        .send(await readFile(new URL("catalog.json", catalogFolder), "utf8"));
    } catch {
      res.status(404).json({ error: "Локальный каталог ещё не собран." });
    }
  });
  app.get("/api/product-skills/download", localRequest, async (_req, res) => {
    try {
      const archive = await readFile(
        new URL("product-thinking-skills.zip", catalogFolder),
      );
      res.attachment("product-thinking-skills.zip").send(archive);
    } catch {
      res.status(404).json({ error: "Архив каталога не найден." });
    }
  });
  app.get(
    "/api/product-skills/mega-download",
    localRequest,
    async (_req, res) => {
      try {
        const archive = await readFile(
          new URL("lean-agile-mindset-skill.zip", catalogFolder),
        );
        res.attachment("lean-agile-mindset-skill.zip").send(archive);
      } catch {
        res.status(404).json({ error: "Архив мегаскилла не найден." });
      }
    },
  );
  app.get("/api/product-skills/mega", localRequest, async (_req, res) => {
    try {
      res
        .type("json")
        .send(
          await readFile(new URL("mega-package.json", catalogFolder), "utf8"),
        );
    } catch {
      res.status(404).json({ error: "Мегаскилл не найден." });
    }
  });
  app.get("/api/product-skills/:slug", localRequest, async (req, res) => {
    const slug = req.params.slug;
    if (
      typeof slug !== "string" ||
      slug.length > 64 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      res.sendStatus(404);
      return;
    }
    try {
      res
        .type("json")
        .send(
          await readFile(
            new URL(`packages/${slug}.json`, catalogFolder),
            "utf8",
          ),
        );
    } catch {
      res.status(404).json({ error: "Шаблон не найден." });
    }
  });
  app.post("/api/generate", async (req, res) => {
    let input;
    try {
      input = validateInput(req.body);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Проверьте параметры.",
      });
      return;
    }
    if (active >= 2) {
      res.status(429).json({
        error: "Уже выполняются два исследования. Повторите через минуту.",
      });
      return;
    }
    active++;
    const stream = req.get("accept")?.split(",").some(
      (value) => value.trim() === progressMediaType,
    );
    const request = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) request.abort();
    });
    res.vary("Accept");
    const writeEvent = (event: GenerationEvent) => {
      if (!res.destroyed) res.write(JSON.stringify(event) + "\n");
    };
    const report = (stage: GenerationStage) => {
      if (stream) writeEvent({ type: "stage", stage });
    };
    try {
      if (stream) res.type(progressMediaType);
      report(input.manualText ? "selecting" : "reading");
      const result = await research(input, undefined, request.signal, () => report("selecting"));
      request.signal.throwIfAborted();
      report("assembling");
      const pkg = await enhancePackage(buildPackage(input, result), input);
      if (res.destroyed) return;
      if (stream) {
        writeEvent({ type: "result", package: pkg });
        res.end();
      } else res.json(pkg);
    } catch (error) {
      if (res.destroyed) return;
      const message = error instanceof Error
        ? error.message
        : "Не удалось прочитать сайт. Попробуйте вставить текст вручную.";
      if (stream) {
        writeEvent({ type: "error", error: message });
        res.end();
      } else res.status(422).json({ error: message });
    } finally {
      active--;
    }
  });
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "API endpoint не найден." }),
  );
  app.use(
    (
      error: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      res.status(400).json({
        error:
          error instanceof SyntaxError
            ? "Некорректный JSON."
            : "Запрос слишком большой или имеет неверный формат.",
      });
    },
  );
  return app;
}
