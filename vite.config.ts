import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const escapeXml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

function pagesMetadata(siteUrl: URL): Plugin {
  return {
    name: "pages-metadata",
    transformIndexHtml(html) {
      return html.replaceAll(
        "__SITE_URL__",
        escapeXml(siteUrl.href.replace(/\/$/, "")),
      );
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escapeXml(siteUrl.href)}</loc></url></urlset>\n`,
      });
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
