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
      const patchY = y * (dryHeight - 1) / (height - 1);
      const top = Math.floor(patchY);
      const bottom = Math.min(top + 1, dryHeight - 1);
      const vertical = patchY - top;
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const patchX = x * (dryWidth - 1) / (width - 1);
        const left = Math.floor(patchX);
        const right = Math.min(left + 1, dryWidth - 1);
        const horizontal = patchX - left;
        const upper = dryPatches[top * dryWidth + left] * (1 - horizontal) + dryPatches[top * dryWidth + right] * horizontal;
        const lower = dryPatches[bottom * dryWidth + left] * (1 - horizontal) + dryPatches[bottom * dryWidth + right] * horizontal;
        const dry = upper * (1 - vertical) + lower * vertical;
        pixels[index] = 0;
        pixels[index + 1] = 0;
        pixels[index + 2] = (dry * 0.9 + random() * 0.1) * 255;
        pixels[index + 3] = 255;
      }
    }
  }

  function spread(point: BurnPoint, beginsAt: number, speed: number, startRadius: number) {
    for (let y = 0; y < height; y++) {
      const offsetY = (y + 0.5) / height - point.y;
      const vertical = offsetY * (offsetY < 0 ? 0.86 : 1.07);
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const horizontal = ((x + 0.5) / width - point.x) * 1.18;
        const distance = Math.max(0, Math.hypot(horizontal, vertical) - startRadius);
        const dryness = pixels[index * 4 + 2] / 255;
        const estimate = beginsAt + distance * speed * (1.31 - dryness * 0.63);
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
      const moisture = 1 - pixels[pixel + 2] / 255;
      const burnDuration = 0.3 + moisture * 0.56;
      const burn = clamp(age / burnDuration);
      const red = Math.round(burn * burn * (3 - 2 * burn) * 255);
      const peak = burnDuration * 0.56;
      const heating = 0.22 + burnDuration * 0.57;
      const cooling = 0.35 + moisture * 0.70;
      const heat = Math.round(clamp(1 - Math.abs(age - peak) / (age < peak ? heating : cooling)) * 255);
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
