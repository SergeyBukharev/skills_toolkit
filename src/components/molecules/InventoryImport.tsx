import { useEffect, useId, useRef, useState, type DragEvent, type MouseEvent } from "react";
import { CircleCheck, FileJson, FileUp, LoaderCircle, ShieldCheck, X } from "lucide-react";
import type { Language } from "../../lib/preferences.ts";
import {
  InventoryError,
  readInventoryFile,
  verifyInventorySelection,
  type Inventory,
  type InventoryErrorCode,
} from "../../lib/inventory-import.ts";
import { Button } from "../atoms/Button.tsx";
import { Notice } from "./Feedback.tsx";
import "./InventoryImport.css";

export type ImportedInventory = { name: string; inventory: Inventory };
type ImportState =
  | { phase: "idle" | "cancelled" | "removed" }
  | { phase: "reading"; name: string }
  | { phase: "error"; code: InventoryErrorCode };

const text = {
  en: {
    title: "Import a skill list",
    format: "One JSON file · up to 5 MB",
    drop: "Drop it here",
    dragging: "Release to import the file",
    private: "Read on this device",
    choose: "Choose file",
    replace: "Replace file",
    reading: "Reading file",
    cancel: "Cancel",
    cancelled: "Import cancelled.",
    removed: "Imported list removed.",
    remove: "Remove imported list",
    count: (count: number) => `${count} ${count === 1 ? "skill" : "skills"} imported`,
    dismiss: "Dismiss error",
    error: {
      multiple: "Choose one JSON file at a time.",
      type: "Choose a file with the .json extension.",
      empty: "This file is empty. Choose an inventory export with content.",
      large: "This file is over 5 MB. Choose a smaller export.",
      json: "This file contains invalid JSON. Check the export and try again.",
      structure: "This JSON does not contain a skill inventory. Choose an installed-skills.json export.",
      read: "Could not read this file. If it is stored in the cloud, download it and try again.",
      timeout: "Reading timed out. Check that the file is available on this device and retry.",
      picker: "The browser needs a mouse, touch, or keyboard to open the file picker. You can also drop a JSON file here.",
    },
  },
  ru: {
    title: "Импорт списка скиллов",
    format: "Один файл JSON · до 5 МБ",
    drop: "Перетащите сюда",
    dragging: "Отпустите файл, чтобы импортировать список",
    private: "Читаем на этом устройстве",
    choose: "Выбрать файл",
    replace: "Заменить файл",
    reading: "Читаем файл",
    cancel: "Отменить",
    cancelled: "Импорт отменён.",
    removed: "Импортированный список убран.",
    remove: "Убрать импортированный список",
    count: (count: number) => `Скиллов из файла: ${count}`,
    dismiss: "Закрыть ошибку",
    error: {
      multiple: "Выберите один файл JSON.",
      type: "Выберите файл с расширением .json.",
      empty: "Файл пуст. Выберите экспорт списка с данными.",
      large: "Файл больше 5 МБ. Выберите экспорт меньшего размера.",
      json: "В файле ошибка JSON. Проверьте экспорт и попробуйте снова.",
      structure: "В этом JSON нет списка скиллов. Выберите экспорт installed-skills.json.",
      read: "Не удалось прочитать файл. Если он хранится в облаке, скачайте его и попробуйте снова.",
      timeout: "Чтение заняло слишком много времени. Убедитесь, что файл доступен на устройстве, и повторите попытку.",
      picker: "Браузер ждёт действия мышью, касанием или клавиатурой для выбора файла. Можно также перетащить сюда файл JSON.",
    },
  },
};

export function InventoryImport({ selected, language, onImport, onRemove }: {
  selected: ImportedInventory | null;
  language: Language;
  onImport: (selection: ImportedInventory) => void;
  onRemove: () => void;
}) {
  const labels = text[language];
  const title = useId();
  const hint = useId();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const attempt = useRef<AbortController | null>(null);
  const dragEntries = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState<ImportState>({ phase: "idle" });

  useEffect(() => () => attempt.current?.abort(), []);

  async function start(files: readonly File[], folder = false) {
    attempt.current?.abort();
    const controller = new AbortController();
    attempt.current = controller;
    try {
      if (folder) throw new InventoryError("type");
      verifyInventorySelection(files);
      const [file] = files;
      setState({ phase: "reading", name: file.name });
      const inventory = await readInventoryFile(file, controller.signal);
      if (controller.signal.aborted) return;
      onImport({ name: file.name, inventory });
      setState({ phase: "idle" });
    } catch (error) {
      if (!controller.signal.aborted) {
        setState({ phase: "error", code: error instanceof InventoryError ? error.code : "read" });
      }
    } finally {
      if (attempt.current === controller) attempt.current = null;
    }
  }

  function openPicker(event: MouseEvent<HTMLButtonElement>) {
    const picker = input.current;
    if (!picker) return;
    picker.value = "";
    if (typeof picker.showPicker === "function") {
      try {
        picker.showPicker();
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          setState({ phase: "error", code: "picker" });
          return;
        }
      }
    }
    if (event.nativeEvent.isTrusted || navigator.userActivation?.isActive) picker.click();
    else setState({ phase: "error", code: "picker" });
  }

  function resetDrag() {
    dragEntries.current = 0;
    setDragging(false);
  }

  function endImport(phase: "idle" | "cancelled" | "removed") {
    attempt.current?.abort();
    setState({ phase });
    choose.current?.focus({ preventScroll: true });
  }

  function drop(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    resetDrag();
    const folder = Array.from(event.dataTransfer.items).some(
      (item) => item.webkitGetAsEntry?.()?.isDirectory,
    );
    void start(Array.from(event.dataTransfer.files), folder);
  }

  const status = state.phase === "reading" ? labels.reading
    : state.phase === "cancelled" ? labels.cancelled
      : state.phase === "removed" ? labels.removed
        : selected ? labels.count(selected.inventory.skills.length) : "";

  return (
    <section className="inventory-import" aria-labelledby={title}>
      <input ref={input} className="ym-disable-keys" type="file" accept=".json,application/json" hidden onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        if (files.length) void start(files);
      }} />
      <div
        className="inventory-import__zone"
        data-dragging={dragging || undefined}
        onDragEnter={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          dragEntries.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={() => {
          if (dragEntries.current > 0) dragEntries.current -= 1;
          if (dragEntries.current === 0) setDragging(false);
        }}
        onDragEnd={resetDrag}
        onDrop={drop}
      >
        <span className="inventory-import__glyph" aria-hidden="true"><FileUp size={22} /></span>
        <div className="inventory-import__copy">
          <h2 id={title}>{labels.title}</h2>
          <p id={hint}>{labels.format}<span className="inventory-import__drag-hint"> · {dragging ? labels.dragging : labels.drop}</span></p>
        </div>
        <button
          ref={choose}
          type="button"
          className="button button--secondary inventory-import__choose"
          aria-describedby={state.phase === "error" ? `${hint} ${errorId}` : hint}
          onClick={openPicker}
        >
          {selected ? labels.replace : labels.choose}
        </button>
      </div>
      <div className="inventory-import__status" role="status">{status}</div>
      {state.phase === "reading" && (
        <div className="inventory-import__row">
          <LoaderCircle className="inventory-import__spinner" size={18} aria-hidden="true" />
          <span className="inventory-import__filename ym-hide-content">{labels.reading} · {state.name}</span>
          <Button type="button" variant="ghost" onClick={() => endImport("cancelled")}>{labels.cancel}</Button>
        </div>
      )}
      {selected && (
        <div className="inventory-import__row">
          <FileJson size={19} aria-hidden="true" />
          <div className="inventory-import__file">
            <strong className="inventory-import__filename ym-hide-content" title={selected.name}>{selected.name}</strong>
            <span><CircleCheck size={13} aria-hidden="true" />{labels.count(selected.inventory.skills.length)}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="inventory-import__remove"
            aria-label={labels.remove}
            title={labels.remove}
            onClick={() => { endImport("removed"); onRemove(); }}
          >
            <X size={17} aria-hidden="true" />
          </Button>
        </div>
      )}
      {state.phase === "error" && (
        <Notice id={errorId} tone="error" role="alert" dismissLabel={labels.dismiss} onDismiss={() => endImport("idle")}>
          {labels.error[state.code]}
        </Notice>
      )}
      <p className="inventory-import__privacy"><ShieldCheck size={14} aria-hidden="true" />{labels.private}</p>
    </section>
  );
}
