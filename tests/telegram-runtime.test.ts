import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

type Update = ReturnType<typeof message>;
type BotFixture = {
  allow?: string;
  public?: string;
  skillPath?: string;
  completionStatuses?: number[];
  completionText?: string;
};

function message(updateId: number, userId: number, text: string, type = "private") {
  return { update_id: updateId, message: { chat: { id: userId, type }, from: { id: userId }, text } };
}

async function runBot(updates: Update[], options: BotFixture = {}) {
  const directory = await mkdtemp(join(tmpdir(), "skills-telegram-"));
  try {
    const skillFolder = join(directory, "skills", "sourdough");
    await mkdir(join(skillFolder, "references"), { recursive: true });
    await cp(new URL("../src/telegram/telegram-bot.mjs", import.meta.url), join(directory, "telegram-bot.mjs"));
    await writeFile(join(directory, "bot.json"), JSON.stringify({
      name: "Bread Coach",
      purpose: "Help people bake sourdough bread.",
      welcome: "How can I help with your loaf?",
      language: "en",
      skills: [{ title: "Sourdough", path: options.skillPath ?? "skills/sourdough/SKILL.md" }],
    }));
    await writeFile(join(skillFolder, "SKILL.md"), "Ask about starter activity before giving timing advice.");
    await writeFile(join(skillFolder, "references", "temperature.md"), "A warm kitchen speeds fermentation.");
    await writeFile(join(skillFolder, "references", "script.sh"), "This shell script must never enter the prompt.");
    await writeFile(join(directory, "unselected.md"), "Unselected local file must never enter the prompt.");
    await writeFile(join(directory, ".env"), [
      "TELEGRAM_BOT_TOKEN=12345:test-token",
      "OPENAI_API_KEY=test-key",
      "OPENAI_MODEL=test-model",
      `TELEGRAM_ALLOWED_USER_IDS=${options.allow ?? ""}`,
      `TELEGRAM_PUBLIC=${options.public ?? "false"}`,
      "",
    ].join("\n"));
    await writeFile(join(directory, "fake-fetch.mjs"), String.raw`
      import { appendFileSync } from 'node:fs';
      let polled = false;
      const completionStatuses = ${JSON.stringify(options.completionStatuses ?? [])};
      globalThis.fetch = async (url, { body, headers }) => {
        const request = JSON.parse(body);
        appendFileSync('traffic.jsonl', JSON.stringify({ url, request, headers }) + '\n');
        switch (url) {
          case 'https://api.telegram.org/bot12345:test-token/getUpdates':
            if (polled) {
              process.emit('SIGINT');
              return Response.json({ ok: true, result: [] });
            }
            polled = true;
            return Response.json({ ok: true, result: ${JSON.stringify(updates)} });
          case 'https://api.openai.com/v1/chat/completions': {
            const status = completionStatuses.shift() ?? 200;
            if (status !== 200) return Response.json({ error: { message: 'Failure for test-key' } }, { status });
            return Response.json({ choices: [{ message: { content: ${JSON.stringify(options.completionText ?? "Is your starter active?")} } }] });
          }
          case 'https://api.telegram.org/bot12345:test-token/sendMessage':
            return Response.json({ ok: true, result: { message_id: 1 } });
          default:
            throw new Error('Unexpected URL');
        }
      };
    `);

    const result = spawnSync(process.execPath, ["--env-file=.env", "--import", "./fake-fetch.mjs", "./telegram-bot.mjs"], {
      cwd: directory,
      encoding: "utf8",
      timeout: 5000,
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
      },
    });
    const trafficFile = await readFile(join(directory, "traffic.jsonl"), "utf8").catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return "";
      throw error;
    });
    const traffic = trafficFile.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
    assert.doesNotMatch(result.stderr + result.stdout, /test-token|test-key/);
    return { result, traffic };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("exported Telegram CLI applies the selected skill to an allowed private message", async () => {
  const { result, traffic } = await runBot([
    message(40, 100, "/start"),
    message(41, 100, "When will my dough rise?"),
    message(42, 200, "The bot must not send this message to OpenAI."),
    message(43, 100, "A group message stays out of OpenAI.", "group"),
  ], { allow: "100, 300" });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(traffic.map(({ url }) => url.split("/").at(-1)),
    ["getUpdates", "sendMessage", "completions", "sendMessage", "sendMessage", "getUpdates"]);
  assert.equal(traffic[1].request.text, "How can I help with your loaf?");
  assert.equal(traffic[2].headers.Authorization, "Bearer test-key");
  const completion = traffic[2].request;
  assert.equal(completion.model, "test-model");
  assert.equal(completion.store, false);
  assert.match(completion.messages[0].content, /Ask about starter activity/);
  assert.match(completion.messages[0].content, /A warm kitchen speeds fermentation/);
  assert.doesNotMatch(completion.messages[0].content, /This shell script|Unselected local file/);
  assert.deepEqual(completion.messages[1], { role: "user", content: "When will my dough rise?" });
  assert.equal(traffic[3].request.chat_id, 100);
  assert.equal(traffic[3].request.text, "Is your starter active?");
  assert.equal(traffic[4].request.chat_id, 200);
  assert.equal(traffic[5].request.offset, 44);
});

test("exported Telegram CLI defaults to closed but lets a private user retrieve their ID", async () => {
  const { result, traffic } = await runBot([message(50, 123456, "/myid"), message(51, 123456, "Let me in")]);
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(traffic.map(({ url }) => url.split("/").at(-1)),
    ["getUpdates", "sendMessage", "sendMessage", "getUpdates"]);
  assert.match(traffic[1].request.text, /123456/);
  assert.match(traffic[2].request.text, /access/i);
});

test("exported Telegram CLI allows private requests without an allowlist only when made public", async () => {
  const { result, traffic } = await runBot([message(50, 123456, "When will my dough rise?")], { public: "true" });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(traffic[1].url, "https://api.openai.com/v1/chat/completions");
});

test("exported Telegram CLI rejects skill paths outside their exported folders before using the network", async () => {
  const { result, traffic } = await runBot([], { skillPath: "skills/../unselected.md" });
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /bot\.json/);
  assert.deepEqual(traffic, []);
});

test("exported Telegram CLI retries a rate-limited completion and delivers the answer", async () => {
  const { result, traffic } = await runBot([message(50, 100, "When will my dough rise?")], { allow: "100", completionStatuses: [429] });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(traffic.map(({ url }) => url.split("/").at(-1)),
    ["getUpdates", "completions", "completions", "sendMessage", "getUpdates"]);
  assert.equal(traffic[3].request.text, "Is your starter active?");
});

test("exported Telegram CLI reports an OpenAI credentials error without logging the upstream response", async () => {
  const { result, traffic } = await runBot([message(50, 100, "When will my dough rise?")], { allow: "100", completionStatuses: [401] });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /HTTP 401/);
  assert.deepEqual(traffic.map(({ url }) => url.split("/").at(-1)),
    ["getUpdates", "completions", "sendMessage", "getUpdates"]);
  assert.match(traffic[2].request.text, /try again/i);
});

test("exported Telegram CLI fits long replies into one message without splitting a Unicode character", async () => {
  const text = "x".repeat(3998);
  const { result, traffic } = await runBot([message(50, 100, "When will my dough rise?")], { allow: "100", completionText: text + "🐈".repeat(42) });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(traffic[2].request.text, text + "…");
});
