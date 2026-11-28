type Motif =
  | "arrows" | "audio" | "axes" | "bars" | "board" | "book" | "branch"
  | "chat" | "check" | "clock" | "compass" | "diamond" | "dial" | "document"
  | "experiment" | "funnel" | "grid" | "heat" | "idea" | "image" | "layers"
  | "lens" | "map" | "matrix" | "network" | "palette" | "people" | "prototype"
  | "pulse" | "seed" | "target" | "type";

const categoryMotifs: Motif[] = [
  "branch", "people", "layers", "arrows", "lens", "experiment", "bars", "board", "book",
];

const titleMotifs: Array<[RegExp, Motif]> = [
  [/double-diamond/, "diamond"],
  [/dieter-rams|usability-score|time-cost/, "dial"],
  [/visual-brainstorm|image-prompt|perceptual-market/, "image"],
  [/ansoff|zwicky|rice-matrix|moscow-prioritization/, "matrix"],
  [/goals-signals|end-to-end-analytics|benchmark/, "pulse"],
  [/apples-creativity|focal-object/, "seed"],
  [/random-word/, "type"],
  [/facilitated-brainstorm|role-based-brainstorm/, "people"],
  [/shadow-brainstorm/, "layers"],
  [/reverse-brainstorm/, "arrows"],
  [/idea-check|nielsen-usability|bastien-scapin/, "check"],
  [/idea-selection-voting/, "board"],
  [/interface-cues|kipling-5w1h|predictability/, "compass"],
  [/usability-smoke|lean-startup|gigo/, "experiment"],
  [/ux-laws|cognitive-review|carmel-context/, "grid"],
  [/code-base/, "layers"],
  [/disruption|contradiction/, "arrows"],
  [/canvas|120 комнат/, "board"],
  [/working-backwards|brain-dump/, "branch"],
  [/pure-task/, "heat"],
  [/marketing|message|aidas|маркетинг|коммуникац/, "audio"],
  [/typography|text-edit|editorial|ux-copy|типограф|редактур|микрокоп/, "type"],
  [/interview|dialogue|feedback|check-in|customer-development-research|интервью|обратн.*связ/, "chat"],
  [/experiment|assumption-test|six-sigma|эксперимент|гипотез/, "experiment"],
  [/heatmap|heat map|теплов.*карт/, "heat"],
  [/customer-development-funnel|growth-funnel|воронк/, "funnel"],
  [/jobs-to-be-done|job-stor|problem|goal|mission|feature-canvas|scope|цель|целеполаг|проблем|мисси/, "target"],
  [/persona|team|leadership|facilitation|icebreaker|ownership|workplace|ship-council|delphi|команд|роль|роли|лидер|персон/, "people"],
  [/navigation|root-cause|issue-tree|five-why|taxonom|branching|triz|навигац|декомпоз|таксоном|дерев|почему|триз/, "branch"],
  [/brainstorm|ideation|creativ|reframe|thinking-field|иде(и|й|я)|мозгов|креатив|переформулир/, "idea"],
  [/palette|палитр|цветов/, "palette"],
  [/layout-grid|component|pattern|design-kit|ui-kit|brand-system|morphological|сетка|сетки|компонент|паттерн/, "grid"],
  [/prototype|прототип/, "prototype"],
  [/map|blueprint|journey|diagram|канва|карта|картирован/, "map"],
  [/analytics|metrics|benchmark|data-informed|economics|growth|forc(es|e)|аналитик|метрик|рост|экономик/, "bars"],
  [/priorit|vote|backlog|kanban|wip-limit|приорит|голосован|бэклог|канбан/, "board"],
  [/check|criteria|selection|validation-board|choice|чек-лист|критери|отбор/, "check"],
  [/audit|usability|heuristic|interface|ergonomic|ux-review|ux-laws|design-review|аудит|юзабил|эвристик|эргономик/, "lens"],
  [/sprint|gantt|roadmap|batch|planning|time-cost|спринт|гант|роадмап|планирован/, "clock"],
  [/flow|delivery|scaling|process|поток|масштаб|доставк|процесс/, "branch"],
  [/cultur|organization|governance|structure|model|культур|организац|структур|модел/, "layers"],
  [/evolution|transform|adapt|kaizen|cycle|circular|spiral|эволюц|трансформац|адаптац|кайдзен|цикл/, "arrows"],
  [/system|network|систем|сетев/, "network"],
  [/interaction|поведени/, "axes"],
  [/navigator|путеводител|mindset/, "book"],
  [/choose|clarification|approach|подход|выбор/, "compass"],
  [/signals|impact|trend|сигнал|тренд/, "axes"],
];

function hashTitle(title: string, identity: string) {
  let hash = 2166136261;
  for (const character of `${title}\0${identity}`.normalize("NFKC").toLowerCase()) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16777619);
  }
  return hash >>> 0;
}

const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const box = (x: number, y: number, w: number, h: number, r = 1.8) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;

export function coverArtwork(title: string, kind: number, identity = "") {
  const key = `${title} ${identity}`.toLowerCase().replaceAll("ё", "е");
  const motif = titleMotifs.find(([pattern]) => pattern.test(key))?.[1]
    ?? (identity ? "document" : categoryMotifs[kind] ?? "book");
  let state = hashTitle(title, identity);
  // A deterministic variation uses the same title in a card and its preview.
  function vary(min: number, max: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor(state / 4294967296 * (max - min + 1));
  }
  const x = vary(27, 36);
  const y = vary(23, 31);
  const h = vary(4, 12);
  const w = vary(8, 17);
  const angle = vary(-6, 6);
  let mark: string;
  let detail = "";

  switch (motif) {
    case "audio": {
      const length = vary(15, 21);
      mark = `M17 24h8l${length} -8v25l${-length} -8h-8zM24 33l3 ${h}h5l-4 ${-h - 1}`;
      detail = `M${47 + (length - 15) / 2} 22q${w} 6 0 12m2 -18q${w + 4} 12 0 24`;
      break;
    }
    case "type":
      mark = `M15 18h21m-10 0v23m-5 0h10m7 -${h}h${w}m-${Math.floor(w / 2)} 0v${h}m-4 0h8`;
      detail = `M13 ${y}h8m15 15h${w + 2}`;
      break;
    case "chat":
      mark = `${box(13, 13, 33, 24, 5)}M19 37v8l9 -8m19 -10h3q5 0 5 5v8l4 5h-6q-4 0 -4 -4v-5`;
      detail = `M20 ${x - 7}h${w + 5}m${-w - 5} 6h${h + 4}`;
      break;
    case "experiment":
      mark = "M24 12h16m-12 0v12L17 40q-2 4 3 4h24q5 0 3 -4L36 24V12";
      detail = `M23 ${38 - h / 3}q${w / 2} -4 ${w} 0q3 2 7 0${ring(x, y, 1.6)}`;
      break;
    case "heat": {
      mark = box(15, 13, 34, 30, 3);
      detail = Array.from({ length: 9 }, (_, i) => ring(22 + i % 3 * 10, 19 + Math.floor(i / 3) * 9, vary(1, 3))).join("");
      break;
    }
    case "funnel":
      mark = "M13 15h38L36 36v7l-8 4V36z";
      detail = `M18 22h28m-23 ${h / 2}h${w + 1}m-9 7h${w / 2}`;
      break;
    case "diamond": {
      const wide = 10 + w / 3;
      mark = `M${32 - wide * 2} 28l${wide} -12 ${wide} 12 -${wide} 12zM32 28l${wide} -12 ${wide} 12 -${wide} 12z`;
      detail = `M${32 - wide} 19v18m${wide * 2} -18v18${ring(32, 28, 2)}`;
      break;
    }
    case "dial":
      mark = `M16 39a19 19 0 1 1 32 0M19 32l3 -1m1 -10 3 2m6 -7v4m9 0 -2 3m5 7 3 1${ring(32, 29, 2.4)}`;
      detail = `M32 29l${x - 27} -${h + 3}M25 40h${w}`;
      break;
    case "image":
      mark = box(12, 13, 40, 30, 4);
      detail = `${ring(21 + h / 2, 22, 2.7)}M16 39l${h + 2} -8 7 4 ${w / 2} -${h} 6 10`;
      break;
    case "matrix":
      mark = `${box(15, 12, 34, 32, 3)}M${x} 12v32M15 ${y}h34`;
      detail = `${ring(x - 7, y - 6, h / 4)}${ring(x + 7, y + 5, w / 5)}M20 38h${h / 2}`;
      break;
    case "pulse":
      mark = `${box(10, 14, 44, 28, 4)}M15 29h9l4 -${h + 1} 5 ${h * 2} 4 -${h - 1}h11`;
      detail = `M18 36h4m22 -15h4${ring(48, 29, 1.6)}`;
      break;
    case "seed":
      mark = "M32 40c-11 0 -15 -9 -15 -18 9 0 16 6 16 17m-1 -1c0 -12 6 -16 15 -18 1 9 -4 19 -15 19v7";
      detail = `M23 29l5 ${h / 2}m10 ${3 - h / 2} 5 -4M${x + 1} 12v${h / 2}`;
      break;
    case "target":
      mark = `${ring(30, 29, 15)}${ring(30, 29, 8)}M30 29l${w + 4} ${-h - 5}m-1 -6v6l7 -1`;
      detail = `${ring(30, 29, 1.7)}M11 ${y}h4m31 12h5`;
      break;
    case "people":
      mark = `${ring(31, 20, 4 + w / 6)}M19 42v-4q0 -9 12 -9t12 9v4z`;
      detail = `${ring(15, y, 3.6)}${ring(48, 47 - y, 3.6)}M7 40q1 -${h} 11 -${h}m26 ${h}q9 -${h + 2} 14 0`;
      break;
    case "branch": {
      const knee = vary(22, 30);
      mark = `M12 29h${knee - 12}m0 0v${-h}h15m-15 ${h}v${h}h15m-15 ${-h}h${w + 5}`;
      detail = `${box(7, 26, 6, 6)}${ring(knee + 17, 29 - h, 2.1)}${ring(knee + 17, 29 + h, 2.1)}${ring(knee + w + 6, 29, 2.1)}`;
      break;
    }
    case "idea":
      mark = "M25 40v-5c0 -5 -7 -7 -7 -15a14 14 0 0 1 28 0c0 8 -7 10 -7 15v5zM28 46h8";
      detail = `M32 35v-${h + 2}m-5 -3l5 3 4 -3M9 17h${w / 3}m38 8h6M${x} 5v4`;
      break;
    case "palette": {
      const r = 8 + w / 4;
      mark = `${ring(25, 24, r)}${ring(40, y - 1, r)}${ring(x, 37, r)}`;
      detail = `${ring(25, 24, 1.8)}${ring(40, y - 1, 1.8)}${ring(x, 37, 1.8)}`;
      break;
    }
    case "grid":
      mark = box(13, 13, 38, 31, 3);
      detail = `${box(17, 17, x - 16, h + 7)}${box(x + 4, 17, 43 - x, w - 2)}${box(17, h + 28, h + 10, 13 - h + 2)}M${x + 4} 36h${43 - x}`;
      break;
    case "prototype":
      mark = `${box(21, 14, 23, 30, 4)}M18 17l-${h} 5 6 22 4 1m27 -28l${h} 5 -6 22 -4 1`;
      detail = `M27 22h${w - 1}m-${w - 1} 6h${h + 3}m-${h + 3} 6h${w - 3}`;
      break;
    case "map":
      mark = "M14 20l12 -6 13 6 11 -5v26l-11 5 -13 -6 -12 5zM26 14v26m13 -20v26";
      detail = `M19 34l${h} -${w / 2}L38 ${y + 7}l8 -8${ring(46, y - 1, 1.9)}`;
      break;
    case "bars":
      mark = "M13 15v29h39";
      detail = Array.from({ length: 4 }, (_, i) => {
        const height = vary(7 + i * 2, 14 + i * 4);
        return box(18 + i * 8, 41 - height, 5, height, 0.9);
      }).join("");
      break;
    case "board":
      mark = box(12, 14, 40, 29, 3);
      detail = `M${x - 2} 14v29m${w - 3} -29v29m-24 -23h5m-5 6h4m-4 6h${h / 2}M${x + 2} 20h${w / 3}m-${w / 3} ${h / 2 + 3}h5m${w - 2} -${h / 2 + 3}h4`;
      break;
    case "check":
      mark = `${box(17, 12, 30, 34, 3)}M26 17h12m-16 ${h} 3 3 5 -6m-8 15 3 3 5 -6`;
      detail = `M34 25h${w / 2}m-${w / 2} 11h${h / 2 + 2}`;
      break;
    case "lens":
      mark = `${ring(27, 25, 13)}M36 35l${w} ${h + 4}`;
      detail = `M18 25q8 -${h + 1} 18 0 -10 ${h + 1} -18 0${ring(27, 25, 2.6)}`;
      break;
    case "clock":
      mark = `${ring(32, 29, 15)}M29 10h6m-3 4v-4m0 19l${x - 31} ${-h}`;
      detail = `M32 29l${w - 7} ${h / 2}m-20 -5h3m20 0h3M32 40v2`;
      break;
    case "layers":
      mark = `M12 ${21 - h / 4} 32 10 52 ${21 - h / 4} 32 ${32 - h / 4}zM12 28l20 ${w / 2 + 3} 20 ${-w / 2 - 3}M12 36l20 ${w / 2 + 3} 20 ${-w / 2 - 3}`;
      detail = `M25 ${20 - h / 4}l7 -3 7 3`;
      break;
    case "arrows":
      mark = `M15 31a17 17 0 0 1 28 -${h + 4}l4 4m-1 -9v10H36m13 8a17 17 0 0 1 -28 ${h + 4}l-4 -4m1 9V35h10`;
      detail = `M26 ${y + 2}h${w - 2}m-${w - 2} 5h${h - 2}`;
      break;
    case "network":
      mark = `M${x} ${y} 16 15m${x - 16} ${y - 15}L49 ${y - 10}M${x} ${y}l-13 15m13 -15l15 ${h}`;
      detail = `${ring(x, y, 3.5)}${ring(16, 15, 2.3)}${ring(49, y - 10, 2.6)}${ring(x - 13, y + 15, 2.4)}${ring(x + 15, y + h, 2.3)}`;
      break;
    case "book":
      mark = `M32 42q-11 -8 -18 -4V15q10 -3 18 5 9 -8 18 -5v23q-9 -3 -18 4zm0 -22v22`;
      detail = `M19 ${y}q4 -1 ${w / 2} 3m12 -3q5 -4 ${h / 2 + 3} -3m-24 10q4 0 7 2`;
      break;
    case "compass":
      mark = `${ring(32, 29, 16)}M${x} ${y}l${w} -${h} -5 ${h + 12}z`;
      detail = "M32 17v2m0 21v2M20 29h2m20 0h2";
      break;
    case "axes":
      mark = "M13 15v28h39";
      detail = `M16 38l${h} -11 8 ${w / 3} 8 -${h} ${w / 2} -6`;
      break;
    case "document": {
      const notch = vary(32, 40);
      mark = `M15 13h${notch - 15}l10 10v20H15zM${notch} 13v10h10`;
      detail = Array.from({ length: 3 }, (_, i) => `M21 ${26 + i * 6}h${vary(6, notch - 19)}`).join("");
      break;
    }
  }

  return { mark, detail, angle };
}
