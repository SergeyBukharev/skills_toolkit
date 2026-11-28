import type { SkillPackage } from "./types.ts";

export const progressMediaType = "application/x-ndjson";
export type GenerationStage = "reading" | "selecting" | "assembling" | "reconnecting";
export type ReportStage = (stage: GenerationStage) => void;
export type GenerationEvent =
  | { type: "stage"; stage: GenerationStage }
  | { type: "result"; package: SkillPackage }
  | { type: "error"; error: string };
