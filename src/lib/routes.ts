const pages = ["create", "library", "guide", "templates", "tour", "terms"] as const;
export type Page = (typeof pages)[number];
export type Route = Page | "not-found";

function atRoot(pathname: string, base: string) {
  return pathname === base || pathname === `${base}index.html` ||
    (base !== "/" && pathname === base.slice(0, -1));
}

export function routeFor(pathname: string, hash: string, base: string): Route {
  if (!atRoot(pathname, base)) return "not-found";
  if (!hash || hash === "#") return "create";
  return pages.find((page) => hash === `#${page}`) ?? "not-found";
}

export function pageHref(page: Page, pathname: string, base: string) {
  return `${atRoot(pathname, base) ? "" : base}#${page}`;
}
