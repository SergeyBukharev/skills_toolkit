import assert from "node:assert/strict";
import { test } from "node:test";
import { phoneViewportZoom } from "../src/lib/phone-viewport.ts";

test("shrinks layout coordinates to the phone width when the browser uses a desktop viewport", () => {
  assert.equal(phoneViewportZoom(980, 393, 851), 980 / 393);
  assert.equal(phoneViewportZoom(980, 851, 393), 980 / 851);
  assert.equal(phoneViewportZoom(980, 320, 568), 980 / 320);
});

test("keeps the browser scale for ordinary phones, tablets and desktop windows", () => {
  assert.equal(phoneViewportZoom(393, 393, 851), 1);
  assert.equal(phoneViewportZoom(412, 393, 851), 1);
  assert.equal(phoneViewportZoom(980, 768, 1024), 1);
  assert.equal(phoneViewportZoom(1280, 1440, 900), 1);
  assert.equal(phoneViewportZoom(980, 0, 0), 1);
});
