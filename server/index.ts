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
const isHomePath = (pathname: string) => pathname === "/" || pathname === "/index.html";
if (production) {
  const dist = path.join(root, "dist");
  app.use("/assets", express.static(path.join(dist, "assets"), {
    index: false, immutable: true, maxAge: "1y",
  }));
  const servePublic = express.static(dist, { index: false });
  app.use((req, res, next) => {
    if (req.path.endsWith(".html")) next();
    else servePublic(req, res, next);
  });
  app.get(/.*/, async (req, res) => {
    const home = isHomePath(req.path);
    const html = await readFile(path.join(dist, home ? "index.html" : "404.html"), "utf8");
    res.set("Cache-Control", "no-cache").status(home ? 200 : 404)
      .type("html").send(html.replaceAll("__SITE_URL__", escape(origin)));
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
      const home = isHomePath(req.path);
      const html = await readFile(path.join(root, home ? "index.html" : "404.html"), "utf8");
      res
        .status(home ? 200 : 404)
        .type("html")
        .send(
          await vite.transformIndexHtml(
            home ? req.originalUrl : "/404.html",
            html.replaceAll("__SITE_URL__", escape(origin)).replaceAll("%BASE_URL%", "/"),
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
