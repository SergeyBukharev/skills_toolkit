export interface TabSource {
  url: string;
  title: string;
  text: string;
}

export function cleanSourceAddress(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin + url.pathname : "";
  } catch {
    return "";
  }
}

// Chrome serializes and runs this function in the main frame's isolated world.
// Every value the function needs must be declared inside it.
export function collectPage(): TabSource | null {
  if ((location.protocol !== "http:" && location.protocol !== "https:") || !document.body) return null;
  const blocked = [
    "script", "style", "noscript", "template", "svg", "canvas", "iframe", "frame", "object", "embed",
    "form", "input", "textarea", "select", "option", "button", "dialog", "[role=textbox]", "[role=dialog]",
    "[role=combobox]", "[role=alertdialog]", "[inert]", "[hidden]", "[aria-hidden=true]",
    "header", "footer", "nav", "aside", "[role=navigation]", "[role=complementary]",
    "[contenteditable]:not([contenteditable=false])", "details:not([open])",
  ].join(",");
  const semantic = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,pre,caption,th,td";
  const limit = 25_000;

  function hidden(node: Element) {
    if (node.matches(blocked)) return true;
    const style = getComputedStyle(node);
    return style.display === "none" || style.visibility !== "visible" || Number(style.opacity) === 0 ||
      style.contentVisibility === "hidden" || /^inset\((?:50|100)%/.test(style.clipPath) ||
      /^rect\((?:0px,?\s*){4}\)$/.test(style.clip);
  }

  // Prefer published content over unrelated semantic blocks in the page chrome.
  function rootFor(selector: string) {
    const candidates = document.querySelectorAll(selector);
    for (let index = 0; index < Math.min(candidates.length, 24); index++) {
      const candidate = candidates[index];
      let ancestor: Element | null = candidate;
      while (ancestor && !hidden(ancestor)) ancestor = ancestor.parentElement;
      if (!ancestor && candidate.getClientRects().length) return candidate;
    }
    return null;
  }

  const root = rootFor("main, [role=main]") ?? rootFor("article") ?? document.body;
  if (hidden(root)) return null;
  function nextSibling(node: Node) {
    let cursor: Node | null = node;
    while (cursor && cursor !== root) {
      if (cursor.nextSibling) return cursor.nextSibling;
      cursor = cursor.parentNode;
    }
    return null;
  }
  const blocks = new Map<Element, string>();
  const range = document.createRange();
  const scrollLeft = Math.max(0, window.scrollX);
  const scrollTop = Math.max(0, window.scrollY);
  const transparent = /^(?:transparent|rgba\(.+,\s*0(?:\.0+)?\))$|\/\s*0(?:\.0+)?%?\s*\)$/;
  let remaining = limit;
  // Bound work on both sparse and unusually large documents.
  let node = root.firstChild;
  for (let visited = 0; node && visited < 8_000 && remaining > 0 && blocks.size < 180; visited++) {
    const cursor: Node = node;
    if (cursor instanceof Element) {
      node = (!hidden(cursor) ? cursor.firstChild : null) ?? nextSibling(cursor);
      continue;
    }
    node = nextSibling(cursor);
    if (cursor.nodeType !== Node.TEXT_NODE) continue;
    const parent = cursor.parentElement;
    const block = parent?.closest(semantic);
    if (!parent || !block || !root.contains(block)) continue;
    const raw = cursor.nodeValue?.slice(0, 3_200) ?? "";
    if (!raw) continue;
    const style = getComputedStyle(parent);
    const fill = style.getPropertyValue("-webkit-text-fill-color") || style.color;
    const gradientText = style.backgroundClip === "text" && style.backgroundImage !== "none";
    if (parseFloat(style.fontSize) === 0 || (transparent.test(fill) && !gradientText)) continue;
    range.setStart(cursor, 0);
    range.setEnd(cursor, raw.length);
    if (![...range.getClientRects()].some((rect) =>
      rect.width > 0 && rect.height > 0 && rect.right + scrollLeft > 0 && rect.bottom + scrollTop > 0,
    )) continue;
    const current = blocks.get(block) ?? "";
    const fragment = raw.replace(/\s+/g, " ").slice(0, Math.min(remaining, Math.max(0, 2_400 - current.length)));
    if (!fragment.trim() && !current) continue;
    blocks.set(block, current + fragment);
    remaining -= fragment.length;
  }

  const text = Array.from(blocks, ([block, value]) => {
    const line = value.trim();
    if (!line) return "";
    return /^H[1-6]$/.test(block.tagName) ? `## ${line}` : line;
  }).filter(Boolean).join("\n\n").slice(0, limit).trim();
  return {
    url: location.origin + location.pathname,
    title: document.title.slice(0, 120).replace(/\s+/g, " ").trim(),
    text,
  };
}

type ChromeApi = {
  tabs: { query(options: { active: true; currentWindow: true }): Promise<{ id?: number; url?: string }[]> };
  scripting: {
    executeScript(options: {
      target: { tabId: number; allFrames: false };
      world: "ISOLATED";
      func: typeof collectPage;
    }): Promise<{ frameId: number; result?: TabSource | null }[]>;
  };
};

export async function inspectActiveTab() {
  const api = (globalThis as typeof globalThis & { chrome?: Partial<ChromeApi> }).chrome;
  if (!api?.tabs || !api.scripting) return { state: "unavailable" } as const;
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    const address = cleanSourceAddress(tab?.url ?? "");
    if (tab?.id === undefined || !address) return { state: "unavailable" } as const;
    const result = await api.scripting.executeScript({
      target: { tabId: tab.id, allFrames: false },
      world: "ISOLATED",
      func: collectPage,
    });
    const source = result.find(({ frameId }) => frameId === 0)?.result;
    if (!source || cleanSourceAddress(source.url) !== address) return { state: "unavailable" } as const;
    if (!source.text) return { state: "empty" } as const;
    return { state: "ready", source: { ...source, url: address } } as const;
  } catch {
    // Restricted or newly navigated tabs can stop being accessible at any time.
    return { state: "unavailable" } as const;
  }
}
