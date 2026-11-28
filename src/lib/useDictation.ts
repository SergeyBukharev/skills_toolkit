import { useEffect, useRef, useState } from "react";
import {
  insertTranscript,
  isDictationKey,
  recognitionConstructor,
  usableField,
  writeField,
  type DictationField,
  type Recognition,
} from "./dictation.ts";

type Phase = "idle" | "requesting" | "listening" | "processing";
type Notice =
  | "permission"
  | "noMicrophone"
  | "noSpeech"
  | "network"
  | "recognitionFailed"
  | "fieldFull"
  | "inserted"
  | "unsupported"
  | "noField"
  | "startFailed"
  | "stopped";
type Selection = { value: string; start: number; end: number };
type PendingKey = { timer: number; field?: DictationField; key: string };
type Session = {
  recognition: Recognition;
  field: DictationField;
  selection: Selection;
  source: "key" | "button";
  final: string;
  stopping: boolean;
  watchdog?: number;
};

const HOLD_MS = 320;
const readSelection = (field: DictationField): Selection => ({
  value: field.value,
  start: field.selectionStart ?? field.value.length,
  end: field.selectionEnd ?? field.value.length,
});

function recognitionError(error: string): Notice {
  if (error === "not-allowed" || error === "service-not-allowed")
    return "permission";
  if (error === "audio-capture") return "noMicrophone";
  if (error === "no-speech") return "noSpeech";
  if (error === "network") return "network";
  return "recognitionFailed";
}

export function useDictation(disabled: boolean, language: "ru" | "en") {
  const [phase, setPhase] = useState<Phase>("idle");
  const [preview, setPreview] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const languageRef = useRef(language);
  const lastField = useRef<DictationField | null>(null);
  const session = useRef<Session | null>(null);
  const pending = useRef<PendingKey | null>(null);
  const held = useRef(false);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function targetField() {
    const focused = document.activeElement;
    if (usableField(focused)) return focused;
    if (usableField(lastField.current)) return lastField.current;
    const fallback = document.querySelector('[data-dictation="default"]');
    return usableField(fallback) ? fallback : null;
  }

  function finish(current: Session, error?: Notice) {
    if (session.current !== current) return;
    session.current = null;
    window.clearTimeout(current.watchdog);
    setPhase("idle");
    setPreview("");
    if (error) {
      setNotice(error);
      return;
    }
    const { field } = current;
    if (!field.isConnected || !usableField(field)) return;
    if (!current.final.trim()) {
      setNotice("noSpeech");
      return;
    }
    const initial = current.selection;
    const { start, end } =
      field.value === initial.value ? initial : readSelection(field);
    const transcript = insertTranscript(
      field.value,
      start,
      end,
      current.final,
      field.maxLength,
    );
    if (!transcript.inserted) {
      setNotice("fieldFull");
      return;
    }
    writeField(field, start, end, transcript.inserted);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      field.animate?.(
        [
          { backgroundColor: "#f8e7bc" },
          { backgroundColor: getComputedStyle(field).backgroundColor },
        ],
        { duration: 540, easing: "cubic-bezier(.2,0,0,1)" },
      );
    }
    setNotice("inserted");
  }

  function start(field: DictationField | null, source: Session["source"]) {
    if (disabled || session.current) return;
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      setNotice("unsupported");
      return;
    }
    if (!field) {
      setNotice("noField");
      return;
    }
    const recognition = new Constructor();
    const current: Session = {
      recognition,
      field,
      selection: readSelection(field),
      source,
      final: "",
      stopping: false,
    };
    session.current = current;
    recognition.lang = languageRef.current === "en" ? "en-US" : "ru-RU";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => {
      if (session.current === current && !current.stopping)
        setPhase("listening");
    };
    recognition.onresult = ({ results }) => {
      if (session.current !== current) return;
      const words = Array.from(results);
      current.final = words
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .join(" ");
      setPreview(words.map((result) => result[0].transcript.trim()).join(" "));
    };
    recognition.onerror = ({ error }) =>
      finish(
        current,
        error === "no-speech" && current.final
          ? undefined
          : recognitionError(error),
      );
    recognition.onend = () => finish(current);
    setNotice(null);
    setPreview("");
    setPhase("requesting");
    try {
      recognition.start();
    } catch {
      finish(current, "startFailed");
    }
  }

  function stop() {
    const current = session.current;
    if (!current || current.stopping) return;
    current.stopping = true;
    setPhase("processing");
    current.watchdog = window.setTimeout(() => {
      finish(current);
      current.recognition.abort();
    }, 1800);
    try {
      current.recognition.stop();
    } catch {
      finish(current);
    }
  }

  useEffect(() => {
    if (disabled) {
      setPhase("idle");
      setPreview("");
      return;
    }
    function flushKey() {
      const press = pending.current;
      if (!press) return;
      window.clearTimeout(press.timer);
      pending.current = null;
      const { field, key } = press;
      if (!field || field !== document.activeElement || !usableField(field))
        return;
      const { value, start, end } = readSelection(field);
      if (
        field.maxLength >= 0 &&
        value.length - end + start + key.length > field.maxLength
      )
        return;
      writeField(field, start, end, key);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (session.current) {
          const current = session.current;
          finish(current, "stopped");
          current.recognition.abort();
        } else {
          setNotice(null);
        }
        return;
      }
      if (!isDictationKey(event)) {
        flushKey();
        return;
      }
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        !recognitionConstructor()
      )
        return;
      if (held.current || pending.current) {
        event.preventDefault();
        return;
      }
      const focused = document.activeElement;
      const field = usableField(focused) ? focused : undefined;
      if (!field && !focused?.matches("[data-dictation-control]")) return;
      if (event.repeat || session.current) return;
      event.preventDefault();
      pending.current = {
        field,
        key: event.key,
        timer: window.setTimeout(() => {
          pending.current = null;
          held.current = true;
          start(field ?? targetField(), "key");
        }, HOLD_MS),
      };
    }
    function keyup(event: KeyboardEvent) {
      if (!isDictationKey(event)) return;
      flushKey();
      held.current = false;
      if (session.current?.source === "key") stop();
    }
    function focusin(event: FocusEvent) {
      if (event.target instanceof Element && usableField(event.target))
        lastField.current = event.target;
    }
    function blur() {
      flushKey();
      held.current = false;
      if (session.current?.source === "key") stop();
    }
    function onVisibility() {
      if (document.hidden) {
        blur();
        stop();
      }
    }
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("keyup", keyup, true);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerdown", flushKey, true);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("focusin", focusin);
    return () => {
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("keyup", keyup, true);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", flushKey, true);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("focusin", focusin);
      if (pending.current) window.clearTimeout(pending.current.timer);
      pending.current = null;
      held.current = false;
      const current = session.current;
      session.current = null;
      if (current) {
        window.clearTimeout(current.watchdog);
        current.recognition.abort();
      }
    };
    // The listeners depend on the enabled state. Session and selection live in refs.
  }, [disabled]);

  return {
    phase: disabled ? "idle" : phase,
    preview: disabled ? "" : preview,
    notice,
    dismissNotice: () => setNotice(null),
    toggle(prepareField?: () => DictationField | null) {
      if (session.current) stop();
      else start(prepareField ? prepareField() : targetField(), "button");
    },
  };
}
