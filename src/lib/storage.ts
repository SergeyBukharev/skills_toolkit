import type { SkillPackage } from "../../shared/types.ts";
const key = "skills-toolkit-library-v1";
export function readLibrary(): SkillPackage[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data)
      ? data.filter(
          (p) =>
            p &&
            typeof p.id === "string" &&
            typeof p.title === "string" &&
            typeof p.slug === "string" &&
            p.files &&
            typeof p.files["SKILL.md"] === "string" &&
            Array.isArray(p.pages) &&
            Array.isArray(p.warnings),
        )
      : [];
  } catch {
    return [];
  }
}
export function writeLibrary(items: SkillPackage[]) {
  localStorage.setItem(key, JSON.stringify(items));
}
