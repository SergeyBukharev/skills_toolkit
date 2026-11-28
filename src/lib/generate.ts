import type { GenerateInput, SkillPackage } from "../../shared/types.ts";
import { progressMediaType, type GenerationEvent, type ReportStage } from "../../shared/generation-progress.ts";

export const isStaticSite = import.meta.env.MODE === "pages";

export async function generateSkill(
  input: GenerateInput,
  signal: AbortSignal,
  report?: ReportStage,
): Promise<SkillPackage> {
  if (isStaticSite) {
    const { generateInBrowser } = await import("./browser-source.ts");
    return generateInBrowser(input, signal, fetch, report);
  }
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: progressMediaType },
    body: JSON.stringify(input),
    signal,
  });
  if (response.ok && response.body && response.headers.get("content-type")?.includes(progressMediaType)) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    function consume(line: string) {
      if (!line.trim()) return;
      const event = JSON.parse(line) as GenerationEvent;
      if (event.type === "error") throw new Error(event.error);
      if (event.type === "stage") report?.(event.stage);
      if (event.type === "result") return event.package;
    }
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) {
          const result = consume(pending + decoder.decode());
          if (result) return result;
          break;
        }
        const lines = (pending + decoder.decode(value, { stream: true })).split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines) {
          const result = consume(line);
          if (result) return result;
        }
      }
      throw new Error("Не удалось получить скилл. Повторите попытку.");
    } finally {
      void reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Не удалось создать скилл.");
  return data as SkillPackage;
}
