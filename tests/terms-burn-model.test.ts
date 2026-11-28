import assert from "node:assert/strict";
import test from "node:test";
import { createBurnModel } from "../src/components/organisms/terms-burn-model.ts";

test("a paper edge ignition keeps burning after release and can consume the corners", () => {
  const sheet = createBurnModel(() => 0.43);
  const red = (x: number, y: number) => sheet.pixels[(y * sheet.width + x) * 4];
  assert.equal(sheet.active, false);
  assert.equal(sheet.progress, 0);

  sheet.ignite({ x: 0, y: 0 });
  sheet.step(1);
  const start = sheet.progress;
  assert(sheet.active);
  assert(start > 0);
  assert.equal(red(sheet.width - 1, sheet.height - 1), 0);

  sheet.step(2);
  assert(sheet.progress > start);
  assert(sheet.sampleEmber());
  sheet.step(20);
  assert(sheet.complete);
  assert.equal(sheet.progress, 1);
  assert.equal(sheet.active, false);
  for (const x of [0, sheet.width - 1]) {
    for (const y of [0, sheet.height - 1]) assert.equal(red(x, y), 255);
  }

  sheet.reset();
  assert.equal(sheet.complete, false);
  assert.equal(sheet.progress, 0);
  assert.equal(red(sheet.width - 1, sheet.height - 1), 0);
});

test("a held turbo flame accelerates burn without restoring damaged paper", () => {
  const slow = createBurnModel(() => 0.43);
  const turbo = createBurnModel(() => 0.43);
  for (const sheet of [slow, turbo]) sheet.ignite({ x: 0.5, y: 0.5 });
  slow.step(1.8);
  turbo.step(1.8, 1);
  assert(turbo.progress > slow.progress);

  const previous = Uint8Array.from(turbo.pixels);
  turbo.ignite({ x: 0.2, y: 0.8 });
  turbo.step(0.3);
  for (let index = 0; index < previous.length; index += 4) {
    assert(turbo.pixels[index] >= previous[index]);
  }
});

test("dry paper burns through sooner while damp fibres smolder longer", () => {
  const dry = createBurnModel(() => 0.95);
  const damp = createBurnModel(() => 0.05);
  const center = (Math.floor(dry.height / 2) * dry.width + Math.floor(dry.width / 2)) * 4;
  for (const sheet of [dry, damp]) {
    sheet.ignite({ x: 0.5, y: 0.5 });
    sheet.step(0.45);
  }
  assert(dry.pixels[center] > damp.pixels[center]);

  for (const sheet of [dry, damp]) sheet.step(0.55);
  assert.equal(dry.pixels[center + 1], 0);
  assert(damp.pixels[center + 1] > 40);
});
