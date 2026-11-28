import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = createApp();
const port = Number(process.env.PORT) || 4310;
const origin = (process.env.SITE_URL || `http://localhost:${port}`).replace(
  /\/$/,
  "",
);
const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
app.get("/robots.txt", (_req, res) =>
  res
    .type("text")
    .send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`,
    ),
);
app.get("/sitemap.xml", (_req, res) =>
  res
    .type("application/xml")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escape(origin)}/</loc></url></urlset>`,
    ),
);
const production = process.argv.includes("--production");
if (production) {
  app.use(express.static(path.join(root, "dist"), { index: false }));
  app.get(/.*/, async (req, res) => {
    if (req.path !== "/") {
      res.status(404).send("Страница не найдена");
      return;
    }
    const html = await readFile(path.join(root, "dist/index.html"), "utf8");
    res.type("html").send(html.replaceAll("__SITE_URL__", escape(origin)));
  });
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: "custom",
  });
  app.use(vite.middlewares);
  app.get(/.*/, async (req, res, next) => {
    try {
      const html = await readFile(path.join(root, "index.html"), "utf8");
      res
        .type("html")
        .send(
          await vite.transformIndexHtml(
            req.originalUrl,
            html.replaceAll("__SITE_URL__", escape(origin)),
          ),
        );
    } catch (error) {
      next(error);
    }
  });
}
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log(`Skills Toolkit: http://localhost:${port}`),
);
