import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, X } from "lucide-react";
import type { GenerateInput, SkillPackage } from "../shared/types.ts";
import { Brand } from "./components/atoms/Brand.tsx";
import { Instrument } from "./components/molecules/Instrument.tsx";
import { SourceForm } from "./components/organisms/SourceForm.tsx";
import { SkillEditor } from "./components/organisms/SkillEditor.tsx";
import { Library } from "./components/organisms/Library.tsx";
import { Guide } from "./components/organisms/Guide.tsx";
import { UpgradeDialog } from "./components/organisms/UpgradeDialog.tsx";
import { VoiceControl } from "./components/molecules/VoiceControl.tsx";
import { example } from "./lib/example.ts";
import { readLibrary, writeLibrary } from "./lib/storage.ts";
import { FREE_SLOTS, libraryLimit } from "./lib/library-limit.ts";
import { generateSkill, isStaticSite } from "./lib/generate.ts";

type Page = "create" | "library" | "guide";
function currentPage(): Page {
  return location.hash === "#library"
    ? "library"
    : location.hash === "#guide"
      ? "guide"
      : "create";
}
export default function App() {
  const [page, setPage] = useState<Page>(currentPage);
  const [pkg, setPkg] = useState<SkillPackage>(example);
  const [library, setLibrary] = useState(readLibrary);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState("structured");
  const [upgrade, setUpgrade] = useState<"last-slot" | "full" | null>(null);
  const main = useRef<HTMLElement>(null);
  const controller = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleted = useRef<SkillPackage[]>([]);
  useEffect(() => {
    if (!isStaticSite) {
      fetch("/api/health")
        .then((r) => r.json())
        .then((data) => setMode(data.mode))
        .catch(() => {});
    }
    const handle = () => setPage(currentPage());
    const pointerFocus = () => {
      document.documentElement.dataset.focusInput = "pointer";
    };
    const keyboardFocus = (event: KeyboardEvent) => {
      if (
        ["Tab", "ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(
          event.key,
        )
      ) {
        delete document.documentElement.dataset.focusInput;
      }
    };
    window.addEventListener("hashchange", handle);
    window.addEventListener("pointerdown", pointerFocus, true);
    window.addEventListener("keydown", keyboardFocus, true);
    return () => {
      window.removeEventListener("hashchange", handle);
      window.removeEventListener("pointerdown", pointerFocus, true);
      window.removeEventListener("keydown", keyboardFocus, true);
      controller.current?.abort();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  function notify(text: string) {
    setNotice(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 5000);
  }
  function navigate(next: Page) {
    location.hash = next === "create" ? "create" : next;
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function generate(input: GenerateInput) {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    try {
      const data = await generateSkill(input, abort.signal);
      if (abort.signal.aborted) return;
      setPkg(data);
      notify("Скилл собран. Проверьте инструкции и скачайте пакет.");
      if (window.matchMedia("(max-width: 650px)").matches) {
        requestAnimationFrame(() =>
          document
            .getElementById("result-heading")
            ?.scrollIntoView({ block: "start" }),
        );
      }
    } catch (error) {
      if (!abort.signal.aborted)
        setError(
          error instanceof Error
            ? error.message
            : "Сервер недоступен. Проверьте, запущено ли приложение.",
        );
    } finally {
      if (controller.current === abort) setBusy(false);
    }
  }
  function persist(items: SkillPackage[]) {
    try {
      writeLibrary(items);
      setLibrary(items);
      return true;
    } catch {
      notify(
        "Память браузера заполнена или недоступна. Скачайте ZIP для сохранения.",
      );
      return false;
    }
  }
  function save() {
    const item = {
      ...pkg,
      id: pkg.id === "example" ? crypto.randomUUID() : pkg.id,
    };
    const latest = readLibrary();
    const limit = libraryLimit(latest, item.id);
    if (limit === "full") {
      setLibrary(latest);
      setUpgrade(limit);
      return;
    }
    if (persist([item, ...latest.filter((p) => p.id !== item.id)])) {
      setPkg(item);
      if (limit === "last-slot") setUpgrade(limit);
      else notify("Сохранено в библиотеке этого браузера.");
    }
  }
  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
          main.current?.scrollIntoView();
        }}
      >
        Перейти к содержимому
      </a>
      <header className="site-header">
        <Brand />
        <nav aria-label="Основная навигация">
          {(
            [
              { id: "create", label: "Конструктор" },
              { id: "library", label: "Библиотека" },
              { id: "guide", label: "Как это работает" },
            ] as const
          ).map((item) => (
            <a
              href={`#${item.id}`}
              key={item.id}
              aria-current={page === item.id ? "page" : undefined}
            >
              {item.label}
              {item.id === "library" && library.length > 0 && (
                <span className="nav-count">{library.length}</span>
              )}
            </a>
          ))}
        </nav>
        <a
          className="library-meter"
          href="#library"
          aria-label={`Библиотека, занято ${library.length} из ${FREE_SLOTS} бесплатных мест`}
        >
          {library.length} / {FREE_SLOTS}
        </a>
      </header>
      <main id="main" className="main-shell" ref={main} tabIndex={-1}>
        {page === "create" ? (
          <>
            <section className="hero">
              <div className="hero__copy">
                <h1>
                  Создайте скилл <span>из материалов сайта.</span>
                </h1>
                <p>
                  Соберите источники, задайте границы исследования и скачайте
                  инструкции для агента.
                </p>
                <div className="hero__platforms">
                  <span>
                    <Check size={13} /> Codex
                  </span>
                  <span>
                    <Check size={13} /> Claude
                  </span>
                  <span>
                    <Check size={13} /> Любой агент
                  </span>
                </div>
              </div>
              <Instrument />
            </section>
            <div className="workspace-label">
              <div>
                <span className="eyebrow">КОНСТРУКТОР СКИЛЛОВ</span>
                {mode === "ai" && <span>AI подключён</span>}
              </div>
              <VoiceControl disabled={busy} />
            </div>
            <div className="workspace">
              <SourceForm
                busy={busy}
                onGenerate={generate}
                onCancel={() => {
                  controller.current?.abort();
                  setBusy(false);
                  notify("Ожидание отменено. Предыдущий результат сохранён.");
                }}
                error={error}
                mode={mode}
              />
              <SkillEditor
                key={pkg.id}
                pkg={pkg}
                onEdit={(path, value) =>
                  setPkg((current) => ({
                    ...current,
                    files: { ...current.files, [path]: value },
                  }))
                }
                onSave={save}
                busy={busy}
                onNotice={notify}
              />
            </div>
          </>
        ) : page === "library" ? (
          <Library
            items={library}
            onOpen={(item) => {
              setPkg(item);
              navigate("create");
            }}
            onDelete={(id) => {
              const old = library;
              if (persist(library.filter((p) => p.id !== id))) {
                notify("Удалено из библиотеки.");
                deleted.current = old;
              }
            }}
            onCreate={() => navigate("create")}
          />
        ) : (
          <Guide onCreate={() => navigate("create")} />
        )}
      </main>
      <footer className="site-footer">
        <span>
          Skills Toolkit <span className="muted">/ Сделано для ясности.</span>
        </span>
        <a href="#guide">
          <BookOpen size={14} /> Руководство
        </a>
        <span className="footer-credit">
          Вдохновлено{" "}
          <a
            href="https://drams.framer.website/"
            target="_blank"
            rel="noreferrer"
          >
            Drams
          </a>{" "}
          и Дитером Рамсом.
        </span>
      </footer>
      {upgrade && (
        <UpgradeDialog
          lastSlot={upgrade === "last-slot"}
          onClose={() => setUpgrade(null)}
          onLibrary={() => {
            setUpgrade(null);
            navigate("library");
          }}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{notice}</span>
          {notice === "Удалено из библиотеки." && (
            <button
              onClick={() => {
                persist(deleted.current);
                setNotice("Удаление отменено.");
              }}
            >
              Отменить
            </button>
          )}
          <button
            aria-label="Закрыть уведомление"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
