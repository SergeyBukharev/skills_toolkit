import { load } from "cheerio";
import { extractPage } from "../shared/parse-source.ts";
import type { SourcePage } from "../shared/types.ts";

export function parsePage(html: string, url: string): SourcePage {
  return extractPage(load(html), url);
}
