import type { GenerateInput, SkillPackage } from "../../shared/types.ts";

export const isStaticSite = import.meta.env.MODE === "pages";

export async function generateSkill(
  input: GenerateInput,
  signal: AbortSignal,
): Promise<SkillPackage> {
  if (isStaticSite) {
    const { generateInBrowser } = await import("./browser-source.ts");
    return generateInBrowser(input, signal);
  }
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Не удалось создать скилл.");
  return data as SkillPackage;
}
