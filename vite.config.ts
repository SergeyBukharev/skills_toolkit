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

function pagesMetrika(siteUrl: URL): Plugin {
  const counter = 114744958;
  return {
    name: "pages-metrika",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "script",
          injectTo: "head",
          children: `
    (function () {
      if (location.origin !== ${JSON.stringify(siteUrl.origin)}) return;
      const src = "https://mc.yandex.ru/metrika/tag.js?id=${counter}";
      if (Array.from(document.scripts).some((script) => script.src === src)) return;
      window.ym = window.ym || function () {
        (window.ym.a = window.ym.a || []).push(arguments);
      };
      window.ym.l = Date.now();
      const tag = document.createElement("script");
      tag.async = true;
      tag.src = src;
      document.head.append(tag);
      window.ym(${counter}, "init", {
        ssr: true, webvisor: true, clickmap: true, ecommerce: "dataLayer",
        referrer: document.referrer, url: location.href,
        accurateTrackBounce: true, trackLinks: true, defer: true, disableYtm: true
      });
      let lastUrl;
      function trackPage() {
        const url = location.href;
        if (url === lastUrl) return;
        window.ym(${counter}, "hit", url, { referer: lastUrl ?? document.referrer });
        lastUrl = url;
      }
      trackPage();
      window.addEventListener("hashchange", trackPage);
    })();
  `,
        },
        {
          tag: "noscript",
          injectTo: "body",
          children: [{
            tag: "img",
            attrs: {
              src: `https://mc.yandex.ru/watch/${counter}`,
              alt: "", width: "1", height: "1", style: "position:absolute;left:-9999px",
            },
          }],
        },
      ];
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
    plugins: [react(), ...(pages ? [pagesMetadata(siteUrl), pagesMetrika(siteUrl)] : [])],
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
