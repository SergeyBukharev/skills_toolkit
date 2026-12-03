import { isPublicCatalogPath, publicCatalogPath, publicTemplateForEditor, publicTemplateForPath } from "../../shared/public-templates.ts";

const pages = ["create", "library", "guide", "templates", "telegram", "tour", "terms"] as const;
export type Page = (typeof pages)[number];
export type Route = Page | "template-detail" | "not-found";

function atRoot(pathname: string, base: string) {
  return pathname === base || pathname === `${base}index.html` ||
    (base !== "/" && pathname === base.slice(0, -1));
}

export function routeFor(pathname: string, hash: string, base: string): Route {
  if (isPublicCatalogPath(pathname, base)) return "templates";
  if (publicTemplateForPath(pathname, base)) return "template-detail";
  if (!atRoot(pathname, base)) return "not-found";
  if (!hash || hash === "#" || publicTemplateForEditor(hash)) return "create";
  return pages.find((page) => hash === `#${page}`) ?? "not-found";
}

export function pageHref(page: Page, pathname: string, base: string) {
  return page === "templates" ? `${base}${publicCatalogPath}` : `${atRoot(pathname, base) ? "" : base}#${page}`;
}
