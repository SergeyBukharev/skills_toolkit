import type { CatalogEntry, CatalogSection } from "../../shared/types.ts";

type Catalog = {
  entries: CatalogEntry[];
  sections: CatalogSection[];
  unmatchedLinks: string[];
  unassignedIds: number[];
};

const ttl = 90_000;
let cached: { value: Catalog; expires: number } | undefined;
let pending: Promise<Catalog> | undefined;

export function loadProductCatalog(): Promise<Catalog> {
  if (cached && cached.expires > Date.now()) return Promise.resolve(cached.value);
  if (pending) return pending;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  pending = fetch("/api/product-skills", {
    mode: "same-origin",
    cache: "no-store",
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("Catalog unavailable");
      const value: Catalog = await response.json();
      cached = { value, expires: Date.now() + ttl };
      return value;
    })
    .finally(() => {
      clearTimeout(timeout);
      pending = undefined;
    });
  return pending;
}
