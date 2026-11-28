import type { CheerioAPI } from "cheerio";
import type { SourcePage } from "./types.ts";
const clean = (text: string) => text.replace(/\s+/g, " ").trim();
export function extractPage($: CheerioAPI, url: string): SourcePage {
  const title = clean(
    $("title").first().text() ||
      $("h1").first().text() ||
      new URL(url).hostname,
  ).slice(0, 200);
  const description = clean(
    $('meta[name="description"]').attr("content") || "",
  ).slice(0, 500);
  $(
    'script,style,noscript,nav,footer,header,aside,[hidden],[aria-hidden="true"]',
  ).remove();
  const rootNode =
    $("main")[0] || $("article")[0] || $("body")[0] || $.root()[0];
  const root = $(rootNode);
  const headings = [
    ...new Set(
      root
        .find("h1,h2,h3")
        .map((_, el) => clean($(el).text()))
        .get()
        .filter(Boolean),
    ),
  ].slice(0, 30);
  const paragraphs = [
    ...new Set(
      root
        .find("p,li,pre")
        .map((_, el) => clean($(el).text()))
        .get()
        .filter((t) => t.length >= 35),
    ),
  ]
    .slice(0, 50)
    .map((t) => t.slice(0, 1000));
  const text = clean(root.text()).slice(0, 30_000);
  const seen = new Set<string>([new URL(url).href]);
  const links: SourcePage["links"] = [];
  root.find("a[href]").each((_, el) => {
    try {
      const link = new URL($(el).attr("href")!, url);
      link.hash = "";
      if (
        link.origin !== new URL(url).origin ||
        !["http:", "https:"].includes(link.protocol) ||
        link.search ||
        /\.(pdf|png|jpe?g|webp|zip|svg|mp4|gif|xml|json)$/i.test(
          link.pathname,
        ) ||
        seen.has(link.href)
      )
        return;
      seen.add(link.href);
      links.push({
        url: link.href,
        title: clean($(el).text()).slice(0, 160) || link.pathname,
      });
    } catch {
      /* Ignore non-web links. */
    }
  });
  return {
    url,
    title,
    description,
    headings,
    paragraphs,
    text,
    links: links.slice(0, 40),
    method: "html",
  };
}
