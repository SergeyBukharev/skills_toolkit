import { buildPackage } from "../shared/generator.ts";
import type { SourcePage, Target } from "../shared/types.ts";
import { cleanSourceAddress, type TabSource } from "./capture.ts";

export interface SkillDraft {
  source?: TabSource;
  includeSource: boolean;
  text: string;
  title: string;
  focus: string;
  target: Target;
  fallbackTitle: string;
}

export function buildTabSkill(draft: SkillDraft) {
  const text = draft.text.trim();
  const url = draft.includeSource ? cleanSourceAddress(draft.source?.url ?? "") : "";
  const title = (draft.title.trim() || draft.source?.title || draft.fallbackTitle).replace(/\s+/g, " ").slice(0, 120);
  const blocks = text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  // Keep every reviewed block within buildPackage's fifteen quoted excerpts.
  const paragraphs: string[] = [];
  const groupSize = Math.max(1, Math.ceil(blocks.length / 15));
  for (let index = 0; index < blocks.length; index += groupSize) {
    paragraphs.push(blocks.slice(index, index + groupSize).join("\n\n"));
  }
  const page: SourcePage = {
    url,
    title,
    description: "",
    headings: text.split("\n").flatMap((line) => {
      const heading = /^#{1,6}\s+(.+)/.exec(line)?.[1]?.trim();
      return heading ? [heading.slice(0, 140)] : [];
    }).slice(0, 12),
    paragraphs,
    text,
    links: [],
    method: url ? "html" : "manual",
  };
  return buildPackage({
    url,
    topic: title,
    focus: draft.focus.trim(),
    depth: 1,
    target: draft.target,
    includeAgents: false,
    ...(url ? {} : { manualText: text }),
  }, { pages: [page], warnings: [] });
}
