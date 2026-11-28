const publicDocuments = ["", "guide/"] as const;

export function escapeXml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
}

export function sitemapXml(siteUrl: URL) {
  const locations = publicDocuments.map((route) => (
    `  <url><loc>${escapeXml(new URL(route, siteUrl).href)}</loc></url>`
  ));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...locations,
    "</urlset>",
    "",
  ].join("\n");
}

export function robotsText(siteUrl: URL) {
  const apiPath = new URL("api/", siteUrl).pathname;
  return `User-agent: *\nDisallow: ${apiPath}\nSitemap: ${new URL("sitemap.xml", siteUrl).href}\n`;
}

export function withSiteUrl(html: string, siteUrl: URL) {
  return html.replaceAll("__SITE_URL__", escapeXml(siteUrl.href.replace(/\/$/, "")));
}
