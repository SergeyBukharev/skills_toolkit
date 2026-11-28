import assert from "node:assert/strict";
import { test } from "node:test";
import {
  InventoryError,
  MAX_INVENTORY_BYTES,
  parseInventoryText,
  verifyInventorySelection,
} from "../src/lib/inventory-import.ts";

const scannedAt = "2026-11-28T12:00:00Z";
const skill = { name: "Example", path: "/demo/SKILL.md", scope: "Codex" };
const errorCode = (code: string) => (error: unknown) =>
  error instanceof InventoryError && error.code === code;

test("inventory imports accept UTF-8 BOM and preserve empty snapshots", () => {
  assert.deepEqual(parseInventoryText(`\uFEFF${JSON.stringify({ scannedAt, skills: [skill] })}`), {
    scannedAt,
    skills: [skill],
  });
  assert.deepEqual(parseInventoryText(JSON.stringify({ scannedAt, skills: [] })), {
    scannedAt,
    skills: [],
  });
});

test("file selection distinguishes multiple, wrong, empty, and oversized files", () => {
  const file = { name: "skills.JSON", size: MAX_INVENTORY_BYTES };
  assert.equal(verifyInventorySelection([file]), undefined);
  assert.throws(() => verifyInventorySelection([file, file]), errorCode("multiple"));
  assert.throws(() => verifyInventorySelection([{ ...file, name: "notes.txt" }]), errorCode("type"));
  assert.throws(() => verifyInventorySelection([{ ...file, size: 0 }]), errorCode("empty"));
  assert.throws(() => verifyInventorySelection([{ ...file, size: file.size + 1 }]), errorCode("large"));
});

test("inventory import distinguishes malformed JSON from an invalid export", () => {
  assert.throws(() => parseInventoryText("{ broken }"), errorCode("json"));
  assert.throws(() => parseInventoryText(JSON.stringify({ items: [skill] })), errorCode("structure"));
  assert.throws(() => parseInventoryText(JSON.stringify({ scannedAt: "unknown", skills: [skill] })), errorCode("structure"));
  assert.throws(() => parseInventoryText(JSON.stringify({ scannedAt, skills: [{ ...skill, path: " " }] })), errorCode("structure"));
});

test("inventory lists deduplicate equivalent Windows paths and keep distinct Unix paths", () => {
  const windows = { ...skill, path: "C:\\Agents\\Demo\\SKILL.md" };
  const unix = { ...skill, path: "/demo/skill.md" };
  const skills = [windows, { ...skill, path: "c:/agents/demo/skill.md" }, skill, skill, unix];
  assert.deepEqual(parseInventoryText(JSON.stringify({ scannedAt, skills })).skills, [windows, skill, unix]);
});
