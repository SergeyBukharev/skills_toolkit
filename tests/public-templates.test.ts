import assert from "node:assert/strict";
import test from "node:test";
import { load } from "cheerio";
import { build } from "vite";
import { buildPublicTemplatePackage, publicTemplateForEditor } from "../shared/public-templates.ts";
import { packageFiles } from "../shared/package.ts";

const site = new URL(`${(process.env.PAGES_URL ?? "https://sergeybukharev.github.io/skills_toolkit").replace(/\/$/, "")}/`);

test("the Pages build publishes linked template cards and indexable method pages without JavaScript", async () => {
  const bundle = await build({ mode: "pages", logLevel: "silent", build: { write: false } });
  assert.ok("output" in bundle);
  const files = new Map(bundle.output.flatMap((file) => file.type === "asset" ? [[file.fileName, file.source.toString()]] : []));
  assert.ok(files.has("templates/index.html"));
  const home = load(files.get("index.html")!);
  assert.ok(home(`#root a[href="${site.pathname}templates/"]`).length);
  const catalog = load(files.get("templates/index.html")!);
  const cards = catalog("main article h3 a");
  assert.ok(cards.length >= 150, "The public catalog keeps the collection's method cards");
  const hrefs = cards.toArray().map((card) => catalog(card).attr("href")!);
  assert.equal(new Set(hrefs).size, hrefs.length);
  const sitemap = files.get("sitemap.xml")!;
  const titles = new Set<string>();
  assert.ok(sitemap.includes(`<loc>${new URL("templates/", site).href}</loc>`));
  for (const href of hrefs) {
    assert.ok(href.startsWith(`${site.pathname}templates/`));
    const route = href.slice(site.pathname.length);
    const html = files.get(`${route}index.html`);
    assert.ok(html, href);
    const page = load(html);
    assert.equal(page('link[rel="canonical"]').attr("href"), new URL(route, site).href);
    const title = page("title").text();
    assert.ok(title.includes(page("main h1").text()));
    assert.ok(!titles.has(title), title);
    titles.add(title);
    assert.ok(page('meta[name="description"]').attr("content")?.length);
    assert.ok(page("main ol li").length >= 3);
    assert.ok(page(`main a[href="${site.pathname}#create?template=${route.split("/")[1]}"]`).length);
    assert.ok(sitemap.includes(`<loc>${new URL(route, site).href}</loc>`));
    assert.doesNotMatch(html, /dropbox|\/api\/product-skills|product-thinking-skills\.zip|[a-z]:\\(?:users|projects)\\/i);
  }
});

test("a public editor link creates an independent exportable skill draft", () => {
  const template = publicTemplateForEditor("#create?template=kanban-flow-design");
  assert.ok(template);
  const url = new URL("templates/kanban-flow-design/", site).href;
  const draft = buildPublicTemplatePackage(template, url);
  assert.notEqual(draft.id, buildPublicTemplatePackage(template, url).id);
  assert.equal(draft.sourceNote, undefined);
  assert.deepEqual(draft.pages, []);
  const files = packageFiles(draft, "codex");
  const instructions = files[".agents/skills/kanban-flow-design/SKILL.md"];
  assert.match(instructions, /^---\nname: kanban-flow-design\n/);
  assert.match(instructions, /лимиты незавершённой работы/);
  assert.ok(files[".agents/skills/kanban-flow-design/references/sources.md"].includes(url));
  assert.doesNotMatch(JSON.stringify(files), /dropbox|\.local\/product-skills/i);
});
