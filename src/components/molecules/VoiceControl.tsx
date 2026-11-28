import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, X } from "lucide-react";
import { useDictation } from "../../lib/useDictation.ts";
import type { DictationField } from "../../lib/dictation.ts";
import "./VoiceControl.css";

export function VoiceControl({
  disabled = false,
  prepareField,
}: {
  disabled?: boolean;
  prepareField?: () => DictationField | null;
}) {
  const { phase, preview, notice, toggle, dismissNotice } =
    useDictation(disabled);
  const [hideStatus, setHideStatus] = useState(false);
  const mic = useRef<HTMLButtonElement>(null);
  const active = phase !== "idle";
  const status = {
    idle: "",
    requesting: "Подключаем микрофон…",
    listening: "Слушаю…",
    processing: "Распознаю речь…",
  }[phase];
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
        aria-label={active ? "Остановить диктовку" : "Начать диктовку"}
        aria-describedby="voice-control-instructions"
        disabled={disabled || phase === "processing"}
        onClick={() => toggle(prepareField)}
      >
        <span className="voice-control__icon" aria-hidden="true">
          <Mic size={16} className="voice-control__mic" />
          <Square size={13} className="voice-control__stop" />
        </span>
        <span>Диктовка</span>
        <kbd aria-hidden="true">K / Л</kbd>
      </button>
      <span id="voice-control-instructions" className="voice-control__sr">
        Удерживайте K или Л в&nbsp;текстовом поле. Отпустите, чтобы вставить
        распознанный текст. Кнопка запускает и&nbsp;останавливает диктовку.
      </span>
      <span role="status" className="voice-control__sr">
        {status || notice}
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
          <strong>{status || notice}</strong>
          {active && preview && (
            <span className="voice-control__preview">{preview}</span>
          )}
        </div>
        <button
          className="voice-control__dismiss"
          type="button"
          aria-label="Закрыть подсказку диктовки"
          onClick={dismissFeedback}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
