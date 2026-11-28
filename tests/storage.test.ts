import { test } from "node:test";
import assert from "node:assert/strict";
import { readLibrary, writeLibrary } from "../src/lib/storage.ts";
import { example } from "../src/lib/example.ts";

test("saving more than twenty skills never silently discards earlier work", () => {
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
    },
  });
  const items = Array.from({ length: 21 }, (_, i) => ({
    ...example,
    id: `test-${i}`,
  }));
  writeLibrary(items);
  assert.deepEqual(
    readLibrary().map((p) => p.id),
    items.map((p) => p.id),
  );
});
