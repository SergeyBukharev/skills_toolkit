import { lstat, open, opendir, realpath } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const CONFIG_BYTES = 256 * 1024;
const INSTRUCTION_BYTES = 32 * 1024;
const REFERENCE_BYTES = 16 * 1024;
const MAX_MESSAGE_LENGTH = 4000;
const POLL_TIMEOUT_SECONDS = 25;
const STRINGS = {
  en: {
    replyLanguage: "English",
    welcome: "Send me a message to get started.",
    id: "Your Telegram user ID is",
    denied: "Access is restricted. Send /myid and share your user ID with the bot owner.",
    longMessage: "Please shorten your message and try again.",
    error: "I couldn't generate a reply. Please try again in a moment.",
  },
  ru: {
    replyLanguage: "Russian",
    welcome: "Отправьте сообщение, чтобы начать.",
    id: "Ваш ID пользователя Telegram",
    denied: "Доступ ограничен. Отправьте /myid и передайте свой ID владельцу бота.",
    longMessage: "Сократите сообщение и отправьте его снова.",
    error: "Не удалось подготовить ответ. Попробуйте ещё раз чуть позже.",
  },
};

class BotError extends Error {
  constructor(message, { retryable = false, retryAfterMs = 0 } = {}) {
    super(message);
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

function readEnvironment() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) throw new BotError("Set TELEGRAM_BOT_TOKEN to the token from BotFather.");
  if (!apiKey) throw new BotError("Set OPENAI_API_KEY to an OpenAI API key.");
  if (!model) throw new BotError("Set OPENAI_MODEL to a Chat Completions model ID.");

  const allowed = (process.env.TELEGRAM_ALLOWED_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  if (allowed.some((id) => !/^[1-9]\d*$/.test(id))) {
    throw new BotError("Use comma-separated numeric user IDs in TELEGRAM_ALLOWED_USER_IDS.");
  }
  return { token, apiKey, model, allowedUsers: new Set(allowed), isPublic: process.env.TELEGRAM_PUBLIC === "true" };
}

async function readText(path, byteLimit) {
  if (!(await lstat(path)).isFile()) throw new Error();
  const file = await open(path, "r");
  try {
    const buffer = Buffer.alloc(byteLimit + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(buffer, length, buffer.length - length, null);
      if (!bytesRead) break;
      length += bytesRead;
    }
    const truncated = length > byteLimit;
    // With stream decoding, an incomplete UTF-8 character at the boundary is discarded.
    const text = new TextDecoder().decode(buffer.subarray(0, Math.min(byteLimit, length)), { stream: truncated });
    return { text, truncated };
  } finally {
    await file.close();
  }
}

async function* markdownReferences(directory, depth = 0) {
  for await (const entry of await opendir(directory)) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && depth < 5) yield* markdownReferences(path, depth + 1);
    if (entry.isFile() && /\.(md|markdown)$/i.test(entry.name) && !(depth === 0 && /^SKILL\.md$/i.test(entry.name))) {
      yield path;
    }
  }
}

async function readSkill(root, skill, instructionLimit, referenceLimit) {
  const match = typeof skill?.path === "string" && /^skills\/([^/\\:\x00-\x1f]+)\/SKILL\.md$/.exec(skill.path);
  if (!match || [".", ".."].includes(match[1]) || typeof skill.title !== "string") {
    throw new BotError("Use skills/<folder>/SKILL.md paths and titles in bot.json.");
  }

  const directory = join(root, "skills", match[1]);
  const entry = join(directory, "SKILL.md");
  try {
    if (relative(directory, await realpath(directory))) throw new Error();
    const main = await readText(entry, instructionLimit);
    let referenceBytes = referenceLimit;
    const references = [];
    for await (const path of markdownReferences(directory)) {
      const content = await readText(path, Math.min(4096, referenceBytes));
      references.push(`${relative(directory, path).replaceAll("\\", "/").slice(0, 160)}\n${content.text}${content.truncated ? "\n[Excerpt]" : ""}`);
      referenceBytes -= Buffer.byteLength(content.text);
      if (referenceBytes <= 0 || references.length >= 8) break;
    }
    return [
      `Skill: ${skill.title.slice(0, 160)}`,
      `${main.text}${main.truncated ? "\n[Excerpt]" : ""}`,
      ...references.map((reference) => `Reference: ${reference}`),
    ].join("\n\n");
  } catch {
    throw new BotError("Check that the skills listed in bot.json are readable files inside the extracted skills folder.");
  }
}

async function readProfile() {
  const root = dirname(await realpath(fileURLToPath(import.meta.url)));
  let profile;
  try {
    const { text, truncated } = await readText(join(root, "bot.json"), CONFIG_BYTES);
    if (truncated) throw new Error();
    profile = JSON.parse(text);
  } catch {
    throw new BotError("Could not read bot.json. Keep it beside telegram-bot.mjs and check its JSON format.");
  }
  if (
    !profile || typeof profile.name !== "string" || typeof profile.purpose !== "string" ||
    typeof profile.welcome !== "string" || !["en", "ru"].includes(profile.language) ||
    !Array.isArray(profile.skills) || profile.skills.length === 0
  ) {
    throw new BotError("bot.json must contain a name, purpose, welcome, language (en or ru), and at least one skill.");
  }

  const instructionLimit = Math.min(8192, Math.floor(INSTRUCTION_BYTES / profile.skills.length));
  const referenceLimit = Math.min(8192, Math.floor(REFERENCE_BYTES / profile.skills.length));
  const skills = [];
  for (const skill of profile.skills) {
    skills.push(await readSkill(root, skill, instructionLimit, referenceLimit));
  }
  const strings = STRINGS[profile.language];
  const instructions = [
    `You are ${profile.name.slice(0, 160)}, a text-only Telegram assistant. Reply in ${strings.replyLanguage}.`,
    profile.purpose.slice(0, 2400),
    "Use the relevant selected skills below. Markdown references provide supporting context. You have no tools and cannot run commands, visit links, access files, or perform actions. If a task requires an unavailable action, explain the limitation. Keep each reply clear and concise.",
    ...skills,
  ].filter(Boolean).join("\n\n");
  return { instructions, strings, welcome: profile.welcome.trim() || strings.welcome };
}

function retryDelay(seconds) {
  return seconds > 0 ? Math.min(Number(seconds) * 1000, 30_000) : 0;
}

async function postJson(url, body, { label, signal, timeout, apiKey }) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    let failure;
    try {
      const headers = { "Content-Type": "application/json" };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
      });
      if (response.ok) return await response.json();

      const { status } = response;
      const retryable = status === 408 || status === 429 || status >= 500;
      let retryAfterMs = retryDelay(response.headers.get("Retry-After"));
      if (status === 429 && !apiKey) {
        const data = await response.json().catch(() => null);
        retryAfterMs = Math.max(retryAfterMs, retryDelay(data?.parameters?.retry_after));
      } else {
        await response.body?.cancel().catch(() => {});
      }
      failure = new BotError(`${label} failed (HTTP ${status}).`, { retryable, retryAfterMs });
    } catch {
      failure = new BotError(`${label} could not be reached.`, { retryable: true });
    }
    if (!failure.retryable || attempt >= 2) throw failure;
    await wait(Math.max(1000 * 2 ** attempt, failure.retryAfterMs), undefined, { signal });
  }
}

function cleanReply(text) {
  if (text.length <= MAX_MESSAGE_LENGTH) return text;
  return `${text.slice(0, MAX_MESSAGE_LENGTH - 1).replace(/[\uD800-\uDBFF]$/, "")}…`;
}

async function runBot({ token, apiKey, model, allowedUsers, isPublic }, profile, signal) {
  const telegram = async (method, body, timeout) => {
    const label = `Telegram ${method}`;
    const data = await postJson(`https://api.telegram.org/bot${token}/${method}`, body, { label, signal, timeout });
    if (!data?.ok) throw new BotError(`${label} failed.`);
    return data.result;
  };
  const send = (chatId, text) => telegram("sendMessage", { chat_id: chatId, text: cleanReply(text), link_preview_options: { is_disabled: true } }, 15_000);

  async function handleMessage(message) {
    if (message?.chat?.type !== "private" || !Number.isSafeInteger(message.chat.id) ||
        !Number.isSafeInteger(message.from?.id) || message.from.is_bot || typeof message.text !== "string") return;

    const chatId = message.chat.id;
    const userId = String(message.from.id);
    const text = message.text.trim();
    const command = /^\/(\w+)(?:@\w+)?(?:\s|$)/.exec(text)?.[1]?.toLowerCase();
    const { strings } = profile;
    if (command === "myid") return send(chatId, `${strings.id} ${userId}`);
    if (!isPublic && !allowedUsers.has(userId)) return send(chatId, strings.denied);
    if (command === "start") return send(chatId, profile.welcome);
    if (command || !text) return;
    if (text.length > MAX_MESSAGE_LENGTH) return send(chatId, strings.longMessage);

    let answer;
    try {
      const result = await postJson(OPENAI_URL, {
        model,
        messages: [{ role: "developer", content: profile.instructions }, { role: "user", content: text }],
        max_completion_tokens: 1000,
        store: false,
      }, { label: "OpenAI chat completions", signal, timeout: 45_000, apiKey });
      const message = result?.choices?.[0]?.message;
      const reply = message?.content || message?.refusal;
      if (typeof reply !== "string" || !reply.trim()) throw new BotError("OpenAI returned an empty reply.");
      answer = reply.trim();
    } catch (error) {
      if (signal.aborted) return;
      console.error(error instanceof BotError ? error.message : "OpenAI request failed.");
      answer = strings.error;
    }
    if (!signal.aborted) await send(chatId, answer);
  }

  console.log("Telegram bot is polling. Press Ctrl+C to stop.");
  if (!isPublic && allowedUsers.size === 0) console.log("Access is closed. Send /myid in Telegram to get your user ID.");
  let offset;
  while (!signal.aborted) {
    let updates;
    try {
      updates = await telegram("getUpdates", { offset, timeout: POLL_TIMEOUT_SECONDS, limit: 20, allowed_updates: ["message"] }, 35_000);
    } catch (error) {
      if (signal.aborted) return;
      if (!(error instanceof BotError) || !error.retryable) throw error;
      console.error(error.message);
      await wait(Math.max(3000, error.retryAfterMs), undefined, { signal });
      continue;
    }
    if (!Array.isArray(updates)) throw new BotError("Telegram getUpdates returned an invalid response.");
    if (updates.length === 0) offset = undefined;
    for (const update of updates) {
      if (signal.aborted) return;
      if (!Number.isSafeInteger(update?.update_id)) continue;
      try {
        await handleMessage(update.message);
      } catch (error) {
        if (!signal.aborted) console.error(error instanceof BotError ? error.message : "Could not process a Telegram update.");
      }
      offset = Math.max(offset ?? 0, update.update_id + 1);
    }
  }
}

const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());
try {
  const environment = readEnvironment();
  const profile = await readProfile();
  await runBot(environment, profile, controller.signal);
} catch (error) {
  if (!controller.signal.aborted) {
    console.error(error instanceof BotError ? error.message : "The Telegram bot stopped unexpectedly.");
    process.exitCode = 1;
  }
}
