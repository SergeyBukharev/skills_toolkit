import { writeFile } from "node:fs/promises";

// Original chevron and sparks. Wire IDs are from the MIT-licensed Rive runtime
// definitions: https://github.com/rive-app/rive-runtime/tree/main/include/rive/generated
const chunks = [Buffer.from([0x52, 0x49, 0x56, 0x45, 7, 0, 0, 0])];
const key = { name: 4, parent: 5, x: 13, y: 14, rotation: 15, sx: 16, sy: 17, opacity: 18 };

function uint(value) {
  const bytes = [];
  while (value >= 0x80) {
    bytes.push((value & 0x7f) | 0x80);
    value >>>= 7;
  }
  bytes.push(value);
  return Buffer.from(bytes);
}

function float(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeFloatLE(value);
  return bytes;
}

function color(argb) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(argb);
  return bytes;
}

function label(value) {
  const bytes = Buffer.from(value);
  return Buffer.concat([uint(bytes.length), bytes]);
}

function object(type, fields = []) {
  chunks.push(uint(type));
  for (const [id, bytes] of fields) chunks.push(uint(id), bytes);
  chunks.push(uint(0));
}

let nextId = 1;
function part(name, x, y, width, height, rotation, tint, opacity = 1) {
  const shapeId = nextId;
  object(3, [
    [key.name, label(name)], [key.x, float(x)], [key.y, float(y)],
    [key.rotation, float(rotation)], [key.opacity, float(opacity)],
  ]);
  object(7, [[key.parent, uint(shapeId)], [20, float(width)], [21, float(height)], [31, float(1.2)]]);
  object(20, [[key.parent, uint(shapeId)]]);
  object(18, [[key.parent, uint(shapeId + 2)], [37, color(tint)]]);
  nextId += 4;
  return shapeId;
}

object(23); // Backboard
object(1, [[key.name, label("Card cue")], [7, float(28)], [8, float(28)]]);

const arrowTop = part("Chevron top", 13.6, 11.6, 7.1, 1.6, Math.PI / 4, 0xffcf8060);
const arrowBottom = part("Chevron bottom", 13.6, 16.4, 7.1, 1.6, -Math.PI / 4, 0xffcf8060);
const sparks = [
  { x: 8, y: 14, dx: -3.5, dy: 0, width: 1.8, tint: 0xffe0a478 },
  { x: 12, y: 8, dx: -2.5, dy: -3.5, width: 1.7, tint: 0xffe0a478 },
  { x: 12, y: 20, dx: -2.5, dy: 3.5, width: 1.7, tint: 0xffe0a478 },
];
const sparkIds = sparks.map(({ x, y, width, tint }, index) =>
  part(`Spark ${index + 1}`, x, y, width, width, Math.PI / 4, tint, 0));

object(31, [[55, label("Chevron and sparks")], [56, uint(60)], [57, uint(30)]]);

function track(property, frames) {
  object(26, [[53, uint(property)]]);
  const keyframe = (frame, value) => object(30, [[67, uint(frame)], [68, uint(1)], [70, float(value)]]);
  for (const [index, [frame, value]] of frames.entries()) {
    keyframe(frame, value);
    const next = frames[index + 1];
    if (!next || value === next[1]) continue;
    const [endFrame, endValue] = next;
    for (let sample = frame + 2; sample < endFrame; sample += 2) {
      const fraction = (sample - frame) / (endFrame - frame);
      const amount = fraction * fraction * (3 - 2 * fraction);
      keyframe(sample, value + (endValue - value) * amount);
    }
  }
}

for (const arrow of [arrowTop, arrowBottom]) {
  object(25, [[51, uint(arrow)]]);
  track(key.x, [[0, 13.6], [13, 15.3], [30, 13.6]]);
}
sparkIds.forEach((id, index) => {
  const { x, y, dx, dy } = sparks[index];
  object(25, [[51, uint(id)]]);
  track(key.x, [[0, x], [4, x], [29, x + dx]]);
  track(key.y, [[0, y], [4, y], [29, y + dy]]);
  track(key.opacity, [[0, 0], [4, 0], [13, 0.68], [29, 0]]);
});

// The entry starts the one-shot animation through the public state machine API.
object(53, [[55, label("Cue")]]);
object(57);
object(62); // Any
object(63); // Entry
object(65, [[151, uint(3)]]); // Entry → fourth state in this layer
object(64); // Exit
object(61, [[149, uint(0)]]); // The first artboard animation

await writeFile(new URL("../src/components/molecules/card-cue.riv", import.meta.url), Buffer.concat(chunks));
