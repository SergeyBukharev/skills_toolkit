import express from "express";
import { validateInput, buildPackage } from "./generator.ts";
import { research } from "./crawl.ts";
import { enhancePackage } from "./ai.ts";

export function createApp() {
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
  app.get("/api/health", (_req, res) =>
    res.json({ ok: true, mode: process.env.AI_API_KEY ? "ai" : "structured" }),
  );
  app.post("/api/generate", async (req, res) => {
    let input;
    try {
      input = validateInput(req.body);
    } catch (error) {
      res
        .status(400)
        .json({
          error:
            error instanceof Error ? error.message : "Проверьте параметры.",
        });
      return;
    }
    if (active >= 2) {
      res
        .status(429)
        .json({
          error: "Уже выполняются два исследования. Повторите через минуту.",
        });
      return;
    }
    active++;
    try {
      const result = await research(input);
      const pkg = await enhancePackage(buildPackage(input, result), input);
      res.json(pkg);
    } catch (error) {
      res
        .status(422)
        .json({
          error:
            error instanceof Error
              ? error.message
              : "Не удалось прочитать сайт. Попробуйте вставить текст вручную.",
        });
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
      res
        .status(400)
        .json({
          error:
            error instanceof SyntaxError
              ? "Некорректный JSON."
              : "Запрос слишком большой или имеет неверный формат.",
        });
    },
  );
  return app;
}
