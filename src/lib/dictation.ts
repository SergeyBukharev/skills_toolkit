export type DictationField = HTMLInputElement | HTMLTextAreaElement;

export function isDictationKey(event: Pick<KeyboardEvent, "code" | "key">) {
  if (event.code && event.code !== "Unidentified") return event.code === "KeyK";
  return /^[kл]$/i.test(event.key);
}

export function insertTranscript(
  text: string,
  start: number,
  end: number,
  transcript: string,
  maxLength = -1,
) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const words = transcript.trim();
  const prefix =
    /[^\s([{«]$/.test(before) && !/^[.,!?;:…%)\]}»]/.test(words) ? " " : "";
  const suffix =
    /^[^\s.,!?;:…%)\]}»]/.test(after) && !/[([{«]$/.test(words) ? " " : "";
  const room =
    maxLength < 0
      ? Infinity
      : Math.max(0, maxLength - before.length - after.length);
  const inserted =
    words && room > prefix.length
      ? (prefix + words + suffix).slice(0, room).replace(/[\uD800-\uDBFF]$/, "")
      : "";
  return {
    value: inserted ? before + inserted + after : text,
    caret: start + inserted.length,
    inserted,
  };
}

export function usableField(
  element: Element | null,
): element is DictationField {
  return (
    (element instanceof HTMLTextAreaElement ||
      (element instanceof HTMLInputElement &&
        element.selectionStart !== null)) &&
    element.hasAttribute("data-dictation") &&
    !element.matches(":disabled, [readonly]") &&
    element.getClientRects().length > 0
  );
}

export function writeField(
  field: DictationField,
  start: number,
  end: number,
  inserted: string,
) {
  if (!inserted) return;
  const value = field.value.slice(0, start) + inserted + field.value.slice(end);
  if (field === document.activeElement) {
    field.setSelectionRange(start, end);
    // A native insertion preserves the editor's undo stack where supported.
    if (document.execCommand("insertText", false, inserted)) return;
  }
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(field, value);
  const caret = start + inserted.length;
  field.setSelectionRange(caret, caret);
  field.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      data: inserted,
      inputType: "insertText",
    }),
  );
}

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };

export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export function recognitionConstructor() {
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}
