import { buildPackage, validateInput } from "../../shared/generator.ts";
import { extractPage } from "../../shared/parse-source.ts";
import { researchSources } from "../../shared/research.ts";
import type { ReportStage } from "../../shared/generation-progress.ts";
import { reconnect } from "./reconnect.ts";
import { validateUrl } from "../../shared/source-url.ts";
import type { SkillPackage } from "../../shared/types.ts";

const limit = 1_500_000;

async function readHtml(response: Response): Promise<string> {
  if (Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error("Страница превышает лимит 1,5 МБ.");
  }
  if (!response.body) throw new Error("Сайт вернул пустую страницу.");

  const reader = response.body.getReader();
  const charset = response.headers
    .get("content-type")
    ?.match(/charset\s*=\s*["']?([^"';\s]+)/i)?.[1];
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder();
  }
  let size = 0;
  let html = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return html + decoder.decode();
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error("Страница превышает лимит 1,5 МБ.");
      }
      html += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function generateInBrowser(
  raw: unknown,
  signal: AbortSignal,
  request: typeof fetch = fetch,
  report?: ReportStage,
): Promise<SkillPackage> {
  const input = validateInput(raw);
  report?.(input.manualText ? "selecting" : "reading");
  const result = await researchSources(
    input,
    async (value) => {
      const url = validateUrl(value);
      if (url.protocol !== "https:") {
        throw new Error(
          "Для чтения в браузере нужен HTTPS. Укажите HTTPS-адрес или вставьте текст страницы.",
        );
      }
      signal.throwIfAborted();
      const controller = new AbortController();
      const cancel = () => controller.abort();
      const timeout = setTimeout(cancel, 12_000);
      signal.addEventListener("abort", cancel, { once: true });
      try {
        const read = () => request(url, {
          method: "GET",
          mode: "cors",
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
          headers: { Accept: "text/html,application/xhtml+xml" },
        });
        const response = value === input.url
          ? await reconnect(read, controller.signal, report)
          : await read();
        if (
          !response.ok ||
          !/\b(?:text\/html|application\/xhtml\+xml)\b/i.test(
            response.headers.get("content-type") || "",
          )
        ) {
          await response.body?.cancel();
          throw new Error(
            response.ok
              ? "Ожидается HTML-страница. Вставьте текст страницы."
              : `Сайт ответил HTTP ${response.status}. Вставьте текст страницы.`,
          );
        }
        const html = await readHtml(response);
        const { load } = await import("cheerio/slim");
        return extractPage(load(html), url.href);
      } catch (error) {
        signal.throwIfAborted();
        if (controller.signal.aborted) {
          throw new Error(
            "Сайт не ответил вовремя. Повторите запрос или вставьте текст страницы.",
          );
        }
        if (!(error instanceof TypeError)) throw error;
        throw new Error(
          "Браузер не смог прочитать этот URL. Откройте конечный адрес страницы после перенаправлений или вставьте текст страницы.",
        );
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
      }
    },
    signal,
    () => report?.("selecting"),
  );
  report?.("assembling");
  return buildPackage(input, result);
}
