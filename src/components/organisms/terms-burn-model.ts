export type BurnPoint = { x: number; y: number };

export interface BurnModel {
  readonly width: number;
  readonly height: number;
  /** R: consumed paper. G: heat. B: dry fibres. A: opaque data texture. */
  readonly pixels: Uint8Array;
  readonly progress: number;
  readonly active: boolean;
  readonly complete: boolean;
  ignite(point: BurnPoint): void;
  step(deltaSeconds: number, turbo?: number): void;
  sampleEmber(): BurnPoint | null;
  reset(): void;
}

const width = 84;
const height = 52;
const cells = width * height;
const dryWidth = 12;
const dryHeight = 8;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function createBurnModel(random = Math.random): BurnModel {
  const pixels = new Uint8Array(cells * 4);
  const arrival = new Float32Array(cells);
  const hotCells = new Uint16Array(cells);
  const dryPatches = new Float32Array(dryWidth * dryHeight);
  let hotCount = 0;
  let time = 0;
  let progress = 0;
  let active = false;
  let complete = false;
  let lastPoint: BurnPoint | null = null;

  function reset() {
    time = 0;
    progress = 0;
    hotCount = 0;
    active = false;
    complete = false;
    lastPoint = null;
    arrival.fill(Infinity);
    for (let index = 0; index < dryPatches.length; index++) dryPatches[index] = random();
    for (let y = 0; y < height; y++) {
      const dryY = Math.floor(y / height * dryHeight);
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const dry = dryPatches[dryY * dryWidth + Math.floor(x / width * dryWidth)];
        pixels[index] = 0;
        pixels[index + 1] = 0;
        pixels[index + 2] = (dry * 0.8 + random() * 0.2) * 255;
        pixels[index + 3] = 255;
      }
    }
  }

  function spread(point: BurnPoint, beginsAt: number, speed: number, startRadius: number) {
    for (let y = 0; y < height; y++) {
      const vertical = (y + 0.5) / height - point.y;
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const horizontal = ((x + 0.5) / width - point.x) * 1.18;
        const distance = Math.max(0, Math.hypot(horizontal, vertical) - startRadius);
        const dryness = pixels[index * 4 + 2] / 255;
        const estimate = beginsAt + distance * speed * (1.17 - dryness * 0.33);
        arrival[index] = Math.min(arrival[index], estimate);
      }
    }
  }

  function ignite(point: BurnPoint) {
    if (complete) return;
    const next = { x: clamp(point.x), y: clamp(point.y) };
    if (lastPoint && Math.hypot(next.x - lastPoint.x, next.y - lastPoint.y) < 0.075) return;
    lastPoint = next;
    const firstSpark = !active;
    active = true;
    spread(next, time, 7.3, 0.033);

    if (firstSpark) {
      // Tiny secondary embers catch later through drier parts of the sheet.
      for (let index = 0; index < 3; index++) {
        const angle = (index + random()) * Math.PI * (2 / 3);
        const reach = 0.23 + random() * 0.28;
        spread({
          x: clamp(next.x + Math.cos(angle) * reach),
          y: clamp(next.y + Math.sin(angle) * reach),
        }, time + 2.15 + random() * 1.3, 8.7, 0.008);
      }
    }
  }

  function step(deltaSeconds: number, turbo = 0) {
    if (!active || !(deltaSeconds > 0)) return;
    time += deltaSeconds * (1 + clamp(turbo) * 1.25);
    hotCount = 0;
    let consumed = 0;
    let warming = false;

    for (let index = 0; index < cells; index++) {
      const pixel = index * 4;
      const age = time - arrival[index];
      const burn = clamp(age / 0.55);
      const red = Math.round(burn * burn * (3 - 2 * burn) * 255);
      const heat = Math.round(clamp(1 - Math.abs(age - 0.21) / 0.66) * 255);
      pixels[pixel] = red;
      pixels[pixel + 1] = heat;
      consumed += red;
      warming ||= heat > 0;
      if (heat > 112 && red > 35 && red < 244) hotCells[hotCount++] = index;
    }

    progress = consumed / (cells * 255);
    complete = progress === 1;
    active = !complete || warming;
  }

  reset();
  return {
    width,
    height,
    pixels,
    get progress() { return progress; },
    get active() { return active; },
    get complete() { return complete; },
    ignite,
    step,
    sampleEmber() {
      if (!hotCount) return null;
      const index = hotCells[Math.floor(random() * hotCount)];
      return { x: (index % width + 0.5) / width, y: (Math.floor(index / width) + 0.5) / height };
    },
    reset,
  };
}
