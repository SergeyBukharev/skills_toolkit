type Point = { x: number; y: number };
type Flake = Point & { vx: number; vy: number; size: number; angle: number; spin: number; heat: number };
type Cinder = { x: number; stack: number; size: number; tone: number };

const soot = ["#090a0a", "#151412", "#211b17", "#2f2720"];

export function createAsh() {
  const falling: Flake[] = [];
  const settled: Cinder[] = [];
  const stacks = new Uint8Array(84);
  let cooldown = 0;

  return {
    get active() { return falling.length > 0; },
    reset() {
      falling.length = 0;
      settled.length = 0;
      stacks.fill(0);
      cooldown = 0;
    },
    step(delta: number, source: Point | undefined, intensity: number) {
      cooldown -= delta;
      if (source && cooldown <= 0 && falling.length < 42) {
        const size = Math.random() < 0.21 ? 3 + Math.random() * 4 : 1 + Math.random() * 2;
        falling.push({
          ...source, size,
          vx: (Math.random() - 0.5) * 0.20,
          vy: 0.05 + Math.random() * 0.12,
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 6,
          heat: Math.random() * 0.8 + 0.2,
        });
        cooldown = (0.044 + Math.random() * 0.09) / (0.85 + intensity * 0.9);
      }

      for (let index = falling.length - 1; index >= 0; index -= 1) {
        const flake = falling[index];
        flake.x = Math.min(0.99, Math.max(0.01, flake.x + flake.vx * delta));
        flake.vy += delta * 0.67;
        flake.y += flake.vy * delta;
        flake.angle += flake.spin * delta;
        flake.heat = Math.max(0, flake.heat - delta * 1.25);
        if (flake.y < 0.978) continue;
        const bin = Math.floor(flake.x * stacks.length);
        const stack = Math.min(7, stacks[bin]);
        stacks[bin] = stack + 1;
        if (settled.length < 330) {
          settled.push({ x: flake.x, stack, size: Math.max(1, Math.round(flake.size / 1.55)), tone: bin % soot.length });
        }
        falling.splice(index, 1);
      }
    },
    draw(canvas: HTMLCanvasElement) {
      const context = canvas.getContext("2d");
      if (!context) return;
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);
      for (const cinder of settled) {
        const x = Math.floor(cinder.x * width);
        const y = height - 1 - cinder.stack - cinder.size;
        context.fillStyle = soot[cinder.tone];
        context.fillRect(x, y, cinder.size + 1, cinder.size);
        context.fillStyle = "#100e0d";
        context.fillRect(x - 1, y + cinder.size, cinder.size + 3, 1);
      }
      for (const flake of falling) {
        const size = Math.round(flake.size);
        context.save();
        context.translate(Math.round(flake.x * width), Math.round(flake.y * height));
        context.rotate(flake.angle);
        context.fillStyle = size > 3 ? "#261b15" : "#211510";
        context.fillRect(-size / 2, -size / 2, size, size);
        if (flake.heat > 0.08) {
          context.globalAlpha = flake.heat;
          context.fillStyle = "#ff9955";
          context.fillRect(size / 2 - 1, -size / 2, 1, size);
        }
        context.restore();
      }
    },
  };
}
