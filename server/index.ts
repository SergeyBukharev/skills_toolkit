import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.ts";
import { robotsText, sitemapXml, withSiteUrl } from "../shared/site-metadata.ts";
import {
  isPublicCatalogPath,
  publicCatalogPath,
  publicTemplateForPath,
  publicTemplatePath,
} from "../shared/public-templates.ts";
import { renderTemplatesDocument } from "../shared/templates-document.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = createApp();
const port = Number(process.env.PORT) || 4310;
const siteUrl = new URL(
  `${(process.env.SITE_URL || `http://localhost:${port}`).replace(/\/$/, "")}/`,
);
app.get("/robots.txt", (_req, res) =>
  res.type("text").send(robotsText(siteUrl)),
);
app.get("/sitemap.xml", (_req, res) =>
  res.type("application/xml").send(sitemapXml(siteUrl)),
);
app.get("/guide", (req, res, next) => {
  if (req.path === "/guide") res.redirect(308, "/guide/");
  else next();
});
app.get(/^\/templates(?:\/[a-z0-9-]+)?$/, (req, res, next) => {
  if (isPublicCatalogPath(req.path, "/") || publicTemplateForPath(req.path, "/")) {
    res.redirect(308, req.path + "/");
  } else {
    next();
  }
});
const templatesIndex = publicCatalogPath + "index.html";
const production = process.argv.includes("--production");
function documentFor(pathname: string) {
  if (pathname === "/" || pathname === "/index.html") return "index.html";
  if (pathname === "/guide/" || pathname === "/guide/index.html") return "guide/index.html";
  if (isPublicCatalogPath(pathname, "/")) return templatesIndex;
  const template = publicTemplateForPath(pathname, "/");
  if (template) return publicTemplatePath(template.slug) + "index.html";
}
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
    const document = documentFor(req.path);
    const html = await readFile(path.join(dist, document ?? "404.html"), "utf8");
    res.set("Cache-Control", "no-cache").status(document ? 200 : 404)
      .type("html").send(withSiteUrl(html, siteUrl));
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
      const document = documentFor(req.path);
      const file = document ?? "404.html";
      const isTemplate = file.startsWith(publicCatalogPath);
      const shell = await readFile(path.join(root, isTemplate ? templatesIndex : file), "utf8");
      const html = isTemplate
        ? renderTemplatesDocument(shell, "/", publicTemplateForPath(req.path, "/"))
        : shell;
      res
        .status(document ? 200 : 404)
        .type("html")
        .send(
          await vite.transformIndexHtml(
            `/${file}`,
            withSiteUrl(html, siteUrl).replaceAll("%BASE_URL%", "/"),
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
