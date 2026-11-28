import { AudioLines, Mic, Square } from "lucide-react";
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
  const { phase, preview, notice, toggle } = useDictation(disabled);
  const active = phase !== "idle";
  const status = {
    idle: "",
    requesting: "Подключаем микрофон…",
    listening: "Слушаю…",
    processing: "Распознаю речь…",
  }[phase];

  return (
    <div className="voice-control" data-phase={phase}>
      <button
        type="button"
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
        Удерживайте K или Л в текстовом поле, отпустите для вставки. Кнопка
        начинает и останавливает диктовку. Распознавание выполняет браузер.
      </span>
      <span role="status" className="voice-control__sr">
        {status || notice}
      </span>
      <div
        className="voice-control__feedback"
        data-visible={Boolean(status || notice)}
        aria-hidden="true"
      >
        {active && <AudioLines size={17} className="voice-control__signal" />}
        <div>
          <strong>{status || notice}</strong>
          {active && preview && (
            <span className="voice-control__preview">{preview}</span>
          )}
        </div>
      </div>
    </div>
  );
}
