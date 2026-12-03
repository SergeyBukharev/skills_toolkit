import type { SkillPackage } from "./types.ts";

export interface TelegramBotDraft {
  name: string;
  purpose: string;
  welcome: string;
  language: "ru" | "en";
  skills: SkillPackage[];
}

function markdownPath(path: string) {
  if (!/\.m(?:d|arkdown)$/i.test(path)) return false;
  return path.split("/").every(segment => (
    segment.length > 0 && segment.length <= 160 &&
    !/[<>:"\\|?*\u0000-\u001f]|[. ]$/.test(segment) &&
    !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment)
  ));
}

export function telegramProjectFiles(draft: TelegramBotDraft): Record<string, string> {
  const { language } = draft;
  const name = draft.name.trim();
  const purpose = draft.purpose.trim();
  const welcome = draft.welcome.trim();
  if (!name || name.length > 64 || !purpose || purpose.length > 2400 || welcome.length > 400) {
    throw new Error("Invalid Telegram bot settings");
  }
  if (!draft.skills.length || draft.skills.some(skill => !skill.files["SKILL.md"]?.trim())) {
    throw new Error("Select at least one skill with a valid SKILL.md");
  }

  const files: Record<string, string> = {
    ".env.example": [
      "TELEGRAM_BOT_TOKEN=",
      "OPENAI_API_KEY=",
      "OPENAI_MODEL=",
      "TELEGRAM_ALLOWED_USER_IDS=",
      "TELEGRAM_PUBLIC=false",
      "",
    ].join("\n"),
    ".gitignore": ".env\n",
  };
  const skills = draft.skills.map((skill, index) => {
    const slug = skill.slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
    const folder = `skills/${index + 1}-${slug || "skill"}`;
    const path = `${folder}/SKILL.md`;
    files[path] = skill.files["SKILL.md"];
    const used = new Set(["skill.md"]);
    const folders = new Set<string>();
    for (const [file, markdown] of Object.entries(skill.files)) {
      if (!markdownPath(file)) continue;
      const key = file.toLowerCase();
      const segments = key.split("/");
      const parents = segments.slice(0, -1).map((_, index) => segments.slice(0, index + 1).join("/"));
      if (used.has(key) || folders.has(key) || parents.some(parent => used.has(parent))) continue;
      used.add(key);
      parents.forEach(parent => folders.add(parent));
      files[`${folder}/${file}`] = markdown;
    }
    return { title: skill.title.trim() || `Skill ${index + 1}`, path };
  });
  files["bot.json"] = JSON.stringify({ name, purpose, welcome, language, skills }, null, 2) + "\n";
  return files;
}
