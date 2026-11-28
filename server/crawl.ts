import type { GenerateInput, ResearchResult } from "../shared/types.ts";
import { researchSources } from "../shared/research.ts";
import { fetchPage } from "./safe-fetch.ts";
import { parsePage } from "./parser.ts";

export function research(
  input: GenerateInput,
  read = fetchPage,
  signal?: AbortSignal,
  onFirstPage?: () => void,
): Promise<ResearchResult> {
  return researchSources(input, async (url) => {
    const page = await read(url);
    return parsePage(page.html, page.url);
  }, signal, onFirstPage);
}
