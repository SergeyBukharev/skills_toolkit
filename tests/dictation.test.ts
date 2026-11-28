import { test } from "node:test";
import assert from "node:assert/strict";
import { isDictationKey, insertTranscript } from "../src/lib/dictation.ts";

test("the same physical key starts dictation in English and Russian layouts", () => {
  assert.equal(isDictationKey({ code: "KeyK", key: "k" }), true);
  assert.equal(isDictationKey({ code: "KeyK", key: "л" }), true);
  assert.equal(isDictationKey({ code: "", key: "Л" }), true);
  assert.equal(isDictationKey({ code: "KeyL", key: "l" }), false);
});

test("dictation replaces the selected range and keeps surrounding words separated", () => {
  assert.deepEqual(insertTranscript("вход CTA выход", 5, 8, "  кнопка  "), {
    value: "вход кнопка выход",
    caret: 11,
    inserted: "кнопка",
  });
  assert.deepEqual(insertTranscript("сеткицвета", 5, 5, " и "), {
    value: "сетки и цвета",
    caret: 8,
    inserted: " и ",
  });
});

test("dictation respects field length and the layout of Markdown lines", () => {
  assert.equal(
    insertTranscript("Текст\n", 6, 6, "слово").value,
    "Текст\nслово",
  );
  assert.equal(insertTranscript("abc", 3, 3, "defgh", 7).value, "abc def");
  assert.equal(insertTranscript("abc", 3, 3, "word", 3).value, "abc");
});
