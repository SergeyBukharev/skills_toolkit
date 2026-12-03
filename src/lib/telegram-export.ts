import { telegramProjectFiles, type TelegramBotDraft } from "../../shared/telegram-project.ts";
import { saveBlob } from "./download.ts";

export async function downloadTelegramBot(draft: TelegramBotDraft) {
  const files = telegramProjectFiles(draft);
  const [{ default: JSZip }, { default: runtime }, { default: guide }] = await Promise.all([
    import("jszip"),
    import("../telegram/telegram-bot.mjs?raw"),
    import("../telegram/README.md?raw"),
  ]);
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  zip.file("telegram-bot.mjs", runtime);
  zip.file("README.md", guide);
  saveBlob(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), "skills-toolkit-telegram-bot.zip");
}
