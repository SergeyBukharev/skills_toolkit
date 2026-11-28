import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { robotsText, sitemapXml, withSiteUrl } from "./shared/site-metadata.ts";

function pagesMetadata(siteUrl: URL): Plugin {
  return {
    name: "pages-metadata",
    transformIndexHtml(html) {
      return withSiteUrl(html, siteUrl);
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: sitemapXml(siteUrl),
      });
      // Crawlers consult robots.txt at the host root. A project Pages site
      // serves its own sitemap but does not control that host-root endpoint.
      if (siteUrl.pathname === "/") {
        this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsText(siteUrl) });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  const siteUrl = new URL(
    `${(process.env.PAGES_URL || "https://sergeybukharev.github.io/skills_toolkit").replace(/\/$/, "")}/`,
  );
  return {
    base: pages ? siteUrl.pathname : "/",
    plugins: [react(), ...(pages ? [pagesMetadata(siteUrl)] : [])],
    build: {
      outDir: pages ? "dist-pages" : "dist",
      sourcemap: false,
      rollupOptions: {
        input: {
          index: fileURLToPath(new URL("./index.html", import.meta.url)),
          guide: fileURLToPath(new URL("./guide/index.html", import.meta.url)),
          notFound: fileURLToPath(new URL("./404.html", import.meta.url)),
        },
      },
    },
    server: {
      host: "127.0.0.1",
      fs: {
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
      },
    },
  };
});
