import type { GenerateInput, ResearchResult, SourcePage } from "./types.ts";

export async function researchSources(
  input: GenerateInput,
  read: (url: string) => Promise<SourcePage>,
  signal?: AbortSignal,
  onFirstPage?: () => void,
): Promise<ResearchResult> {
  signal?.throwIfAborted();
  if (input.manualText)
    return {
      pages: [
        {
          url: input.url,
          title: input.topic || (input.url ? new URL(input.url).hostname : "Скилл из текста"),
          description: "Текст предоставлен пользователем",
          headings: [],
          paragraphs: input.manualText
            .split(/\n\s*\n/)
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 50),
          text: input.manualText,
          links: [],
          method: "manual",
        },
      ],
      warnings: input.url ? [
        "Использован вставленный текст. Страница по URL не загружалась.",
      ] : [],
    };
  const page = await read(input.url);
  signal?.throwIfAborted();
  if (page.text.length < 80)
    throw new Error(
      "На странице мало доступного текста. Возможно, сайт требует JavaScript или вход. Вставьте текст вручную.",
    );
  onFirstPage?.();
  const result: ResearchResult = { pages: [page], warnings: [] };
  const words = input.focus
    .toLowerCase()
    .split(/\s+/)
    .filter((x) => x.length > 3);
  const score = (link: { title: string; url: string }) =>
    words.reduce(
      (sum, word) =>
        sum +
        Number((link.title + " " + link.url).toLowerCase().includes(word)),
      0,
    );
  const links = [...page.links]
    .sort((a, b) => score(b) - score(a))
    .slice(0, input.depth - 1);
  // Bounded sequential reads avoid overloading the source and make the limit explicit.
  for (const link of links) {
    signal?.throwIfAborted();
    try {
      const next = await read(link.url);
      if (new URL(next.url).origin !== new URL(page.url).origin) {
        result.warnings.push(
          `${link.url}: редирект за пределы сайта, материал исключён.`,
        );
        continue;
      }
      if (next.text.length < 80) throw new Error("недостаточно текста");
      if (!result.pages.some((p) => p.url === next.url))
        result.pages.push(next);
    } catch (error) {
      signal?.throwIfAborted();
      result.warnings.push(
        `${link.url}: ${error instanceof Error ? error.message : "не удалось загрузить"}`,
      );
    }
  }
  if (result.pages.length < input.depth && !links.length && input.depth > 1)
    result.warnings.push(
      "На странице нет подходящих внутренних ссылок. Проанализирована только исходная страница.",
    );
  return result;
}
