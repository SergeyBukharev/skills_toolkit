import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryLimit } from "../src/lib/library-limit.ts";
import { example } from "../src/lib/example.ts";

test("the tenth distinct skill is saved and the next requires space", () => {
  const skills = Array.from({ length: 9 }, (_, index) => ({
    ...example,
    id: String(index),
  }));
  assert.equal(libraryLimit(skills, "tenth"), "last-slot");
  assert.equal(
    libraryLimit([...skills, { ...example, id: "tenth" }], "extra"),
    "full",
  );
});

test("existing skills remain editable even above the new free limit", () => {
  const skills = Array.from({ length: 12 }, (_, index) => ({
    ...example,
    id: String(index),
  }));
  assert.equal(libraryLimit(skills, "11"), "available");
  assert.equal(libraryLimit(skills.slice(0, 9), "new"), "last-slot");
});
