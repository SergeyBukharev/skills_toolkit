export type Target = "codex" | "claude" | "generic";
export type SubagentRole = "researcher" | "reviewer";

export interface GenerateInput {
  url: string;
  topic: string;
  focus: string;
  depth: 1 | 3 | 6;
  target: Target;
  includeAgents: boolean;
  manualText?: string;
  subagentRole?: SubagentRole;
  subagentTask?: string;
}
export interface SourcePage {
  url: string;
  title: string;
  description: string;
  headings: string[];
  paragraphs: string[];
  text: string;
  links: { title: string; url: string }[];
  method: "html" | "manual";
}
export interface ResearchResult {
  pages: SourcePage[];
  warnings: string[];
}
export interface SkillPackage {
  id: string;
  slug: string;
  title: string;
  url: string;
  createdAt: string;
  target: Target;
  mode: "structured" | "ai" | "example";
  pages: SourcePage[];
  warnings: string[];
  files: Record<string, string>;
  includeAgents: boolean;
  subagentRole?: SubagentRole;
}
