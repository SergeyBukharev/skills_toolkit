import type { SkillPackage } from "../../shared/types.ts";

export const FREE_SLOTS = 10;

export function libraryLimit(skills: SkillPackage[], id: string) {
  if (skills.some((skill) => skill.id === id)) return "available";
  if (skills.length >= FREE_SLOTS) return "full";
  return skills.length === FREE_SLOTS - 1 ? "last-slot" : "available";
}
