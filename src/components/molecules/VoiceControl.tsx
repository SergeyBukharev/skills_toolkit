import { useEffect, useId, useRef, useState } from "react";
import { AudioLines, Mic, Square, X } from "lucide-react";
import { useDictation } from "../../lib/useDictation.ts";
import type { DictationField } from "../../lib/dictation.ts";
import "./VoiceControl.css";

const copy = {
  ru: {
    label: "Диктовка",
    start: "Начать диктовку",
    stop: "Остановить диктовку",
    instructions: "Удерживайте K или Л в текстовом поле. Отпустите, чтобы вставить распознанный текст. Кнопка запускает и останавливает диктовку.",
    close: "Закрыть подсказку диктовки",
    idle: "",
    requesting: "Подключаем микрофон…",
    listening: "Слушаю…",
    processing: "Распознаю речь…",
    permission: "Разрешите доступ к микрофону в настройках браузера.",
    noMicrophone: "Браузер не нашёл микрофон.",
    noSpeech: "Речь не распознана. Попробуйте ещё раз.",
    network: "Сервис распознавания речи недоступен.",
    recognitionFailed: "Не удалось распознать речь. Попробуйте ещё раз.",
    fieldFull: "В поле больше нет места для текста.",
    inserted: "Текст вставлен.",
    unsupported: "Диктовка недоступна в этом браузере. Поля можно заполнять с клавиатуры.",
    noField: "Откройте или выберите текстовое поле для диктовки.",
    startFailed: "Микрофон недоступен. Попробуйте кнопку диктовки.",
    stopped: "Диктовка остановлена.",
  },
  en: {
    label: "Dictation",
    start: "Start dictation",
    stop: "Stop dictation",
    instructions: "Hold K or Л in a text field. Release the key to insert the transcript. The button starts and stops dictation.",
    close: "Close dictation feedback",
    idle: "",
    requesting: "Connecting to the microphone…",
    listening: "Listening…",
    processing: "Transcribing…",
    permission: "Allow microphone access in your browser settings.",
    noMicrophone: "The browser couldn’t find a microphone.",
    noSpeech: "No speech was recognized. Try again.",
    network: "The speech recognition service is unavailable.",
    recognitionFailed: "Couldn’t recognize speech. Try again.",
    fieldFull: "There’s no room for more text in this field.",
    inserted: "Text inserted.",
    unsupported: "This browser doesn’t support dictation. You can still type in the fields.",
    noField: "Open or select a text field for dictation.",
    startFailed: "The microphone is unavailable. Try the dictation button.",
    stopped: "Dictation stopped.",
  },
};

export function VoiceControl({
  disabled = false,
  prepareField,
  language = "ru",
}: {
  disabled?: boolean;
  prepareField?: () => DictationField | null;
  language?: "ru" | "en";
}) {
  const t = copy[language];
  const { phase, preview, notice, toggle, dismissNotice } =
    useDictation(disabled, language);
  const [hideStatus, setHideStatus] = useState(false);
  const mic = useRef<HTMLButtonElement>(null);
  const instructionsId = useId();
  const active = phase !== "idle";
  const status = active ? t[phase] : notice ? t[notice] : "";
  useEffect(() => {
    if (!active) setHideStatus(false);
  }, [active]);
  const feedbackVisible = active ? !hideStatus : Boolean(notice);
  function dismissFeedback() {
    if (active) setHideStatus(true);
    else dismissNotice();
    mic.current?.focus({ preventScroll: true });
  }

  return (
    <div className="voice-control" data-phase={phase}>
      <button
        type="button"
        ref={mic}
        className="voice-control__key"
        data-dictation-control
        aria-label={active ? t.stop : t.start}
        aria-describedby={instructionsId}
        disabled={disabled || phase === "processing"}
        onClick={() => toggle(prepareField)}
      >
        <span className="voice-control__icon" aria-hidden="true">
          <Mic size={16} className="voice-control__mic" />
          <Square size={13} className="voice-control__stop" />
        </span>
        <span>{t.label}</span>
        <kbd aria-hidden="true">K / Л</kbd>
      </button>
      <span id={instructionsId} className="voice-control__sr">
        {t.instructions}
      </span>
      <span role="status" className="voice-control__sr">
        {status}
      </span>
      <div
        className="voice-control__feedback"
        data-visible={feedbackVisible}
        inert={!feedbackVisible}
      >
        {active && (
          <AudioLines
            size={17}
            className="voice-control__signal"
            aria-hidden="true"
          />
        )}
        <div aria-hidden="true">
          <strong>{status}</strong>
          {active && preview && (
            <span className="voice-control__preview ym-hide-content">{preview}</span>
          )}
        </div>
        <button
          className="voice-control__dismiss"
          type="button"
          aria-label={t.close}
          onClick={dismissFeedback}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
