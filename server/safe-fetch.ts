import dns from "node:dns/promises";
import { Agent, fetch } from "undici";
import { isPublicAddress, validateUrl } from "../shared/source-url.ts";
export { isPublicAddress, validateUrl } from "../shared/source-url.ts";

export async function fetchPage(
  value: string,
): Promise<{ html: string; url: string }> {
  let url = validateUrl(value);
  const signal = AbortSignal.timeout(15_000);
  for (let redirect = 0; redirect < 5; redirect++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = await dns.lookup(host, { all: true });
    if (!addresses.length || addresses.some((x) => !isPublicAddress(x.address)))
      throw new Error("Домен указывает на закрытую или служебную сеть.");
    const chosen = addresses[0];
    const agent = new Agent({
      connect: {
        lookup: (_hostname, options, callback) => {
          if ((options as { all?: boolean }).all) callback(null, [chosen]);
          else callback(null, chosen.address, chosen.family);
        },
      },
    });
    try {
      const response = await fetch(url, {
        dispatcher: agent,
        redirect: "manual",
        signal,
        headers: {
          "User-Agent": "SkillsToolkit/1.0 (public page research)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location) throw new Error("Сайт вернул редирект без адреса.");
        url = validateUrl(new URL(location, url).href);
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(
          `Сайт ответил HTTP ${response.status}. Попробуйте другую страницу или вставьте текст.`,
        );
      }
      const type = response.headers.get("content-type") || "";
      if (!/text\/html|application\/xhtml\+xml/i.test(type)) {
        await response.body?.cancel();
        throw new Error(
          "Ожидается HTML-страница. PDF и другие файлы пока не поддерживаются.",
        );
      }
      if (Number(response.headers.get("content-length")) > 1_500_000) {
        await response.body?.cancel();
        throw new Error("Страница слишком большая (лимит 1,5 МБ).");
      }
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of response.body!) {
        size += chunk.byteLength;
        if (size > 1_500_000) {
          await response.body?.cancel().catch(() => {});
          throw new Error("Страница превышает лимит 1,5 МБ.");
        }
        chunks.push(chunk);
      }
      return { html: Buffer.concat(chunks).toString("utf8"), url: url.href };
    } finally {
      await agent.close();
    }
  }
  throw new Error("Слишком много перенаправлений.");
}
