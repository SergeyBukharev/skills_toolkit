import assert from "node:assert/strict";
import test from "node:test";
import { gamepadDirection, spatialCandidate } from "../src/lib/gamepad.ts";

test("directional navigation favors the same row or column and ignores other directions", () => {
  const origin = { x: 10, y: 10 };
  const candidates = [{ x: 0, y: 10 }, { x: 25, y: 26 }, { x: 32, y: 10 }, { x: 12, y: 70 }];
  assert.equal(spatialCandidate(origin, candidates, "right"), 2);
  assert.equal(spatialCandidate(origin, candidates, "left"), 0);
  assert.equal(spatialCandidate(origin, candidates, "up"), -1);
});

test("standard gamepad directions respect the stick dead zone and approach", () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  assert.equal(gamepadDirection(buttons, [0.3, -0.3]), null);
  assert.equal(gamepadDirection(buttons, [-0.7, -0.8]), "up");
  buttons[13].pressed = true;
  assert.equal(gamepadDirection(buttons, [-0.9, 0]), "down");
});
