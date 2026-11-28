import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { toast, Toaster } from "sonner";
import type { GenerateInput, SkillPackage } from "../shared/types.ts";
import type { GenerationStage } from "../shared/generation-progress.ts";
import { Brand } from "./components/atoms/Brand.tsx";
import { Button } from "./components/atoms/Button.tsx";
import { feedbackIcons, Notice, PageSkeleton, type FeedbackTone } from "./components/molecules/Feedback.tsx";
import { Footer } from "./components/organisms/Footer.tsx";
import { SourceForm } from "./components/organisms/SourceForm.tsx";
import { SkillEditor } from "./components/organisms/SkillEditor.tsx";
import { UpgradeDialog } from "./components/organisms/UpgradeDialog.tsx";
import { example } from "./lib/example.ts";
import { readLibrary, writeLibrary } from "./lib/storage.ts";
import { FREE_SLOTS, libraryLimit } from "./lib/library-limit.ts";
import { generateSkill, isStaticSite } from "./lib/generate.ts";
import { loadProductCatalog } from "./lib/catalog-cache.ts";
import { pageHref, routeFor, type Page } from "./lib/routes.ts";
import { usePreferences } from "./lib/preferences.ts";
import { playThemeSound } from "./lib/theme-sound.ts";
import { installGamepadNavigation } from "./lib/gamepad.ts";
import { useScrollHeader } from "./lib/useScrollHeader.ts";

const loadLibrary = () => import("./components/organisms/Library.tsx");
const loadGuide = () => import("./components/organisms/Guide.tsx");
const loadTemplates = () => import("./components/organisms/ProductCatalog.tsx");
const Library = lazy(() => loadLibrary().then(({ Library }) => ({ default: Library })));
const Guide = lazy(() => loadGuide().then(({ Guide }) => ({ default: Guide })));
const ProductCatalog = lazy(() => loadTemplates().then(({ ProductCatalog }) => ({ default: ProductCatalog })));
const Terms = lazy(() => import("./components/organisms/Terms.tsx").then(({ Terms }) => ({ default: Terms })));
const NotFound = lazy(() => import("./components/organisms/NotFound.tsx").then(({ NotFound }) => ({ default: NotFound })));

const base = import.meta.env.BASE_URL;
const getPage = () => routeFor(location.pathname, location.hash, base);
const href = (page: Page) => pageHref(page, location.pathname, base);
const destinations = [
  { id: "create", ru: "Конструктор", en: "Builder" },
  { id: "templates", ru: "Шаблоны", en: "Templates" },
  { id: "library", ru: "Библиотека", en: "Library" },
  { id: "guide", ru: "Руководство", en: "Guide" },
] as const;

function prefetch(page: Page) {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (connection?.saveData || connection?.effectiveType?.includes("2g")) return;
  if (page === "guide") void loadGuide().catch(() => {});
  if (page === "library") void loadLibrary().catch(() => {});
  if (page === "templates" && !isStaticSite) {
    void loadTemplates().catch(() => {});
    void loadProductCatalog().catch(() => {});
  }
}

const toastIcons = {
  info: <feedbackIcons.info size={17} aria-hidden="true" />,
  success: <feedbackIcons.success size={17} aria-hidden="true" />,
  warning: <feedbackIcons.warning size={17} aria-hidden="true" />,
  error: <feedbackIcons.error size={17} aria-hidden="true" />,
};

class ScreenBoundary extends Component<{ children: ReactNode; en: boolean }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { en } = this.props;
    return (
      <div className="screen-error">
        <Notice tone="error" role="alert">
          <p>{en ? "Could not load this screen. Check your connection and reload." : "Не удалось загрузить экран. Проверьте соединение и обновите страницу."}</p>
          <Button onClick={() => location.reload()}>{en ? "Reload page" : "Обновить страницу"}</Button>
        </Notice>
      </div>
    );
  }
}

export default function App() {
  const [page, setPage] = useState(getPage);
  const [pkg, setPkg] = useState<SkillPackage>(example);
  const [library, setLibrary] = useState(readLibrary);
  const [busy, setBusy] = useState(false);
  const [generationStage, setGenerationStage] = useState<GenerationStage>("reading");
  const [generatedId, setGeneratedId] = useState<string>();
  const [error, setError] = useState("");
  const [mode, setMode] = useState("structured");
  const [localFeatures, setLocalFeatures] = useState<boolean | null>(isStaticSite ? false : null);
  const [upgrade, setUpgrade] = useState<"last-slot" | "full" | null>(null);
  const { language, theme, changeLanguage, changeTheme } = usePreferences();
  const en = language === "en";
  const header = useScrollHeader();
  const main = useRef<HTMLElement>(null);
  const controller = useRef<AbortController | null>(null);
  const previousPage = useRef(page);
  const openingEditor = useRef(false);

  useEffect(() => {
    const health = new AbortController();
    if (!isStaticSite) {
      fetch("/api/health", { signal: health.signal })
        .then(async (response) => {
          if (!health.signal.aborted)
            setLocalFeatures(response.headers.get("X-Toolkit-Local") === "enabled");
          if (response.ok) {
            const data = await response.json();
            if (!health.signal.aborted && data?.mode === "ai") setMode("ai");
          }
        })
        .catch(() => {
          if (!health.signal.aborted) setLocalFeatures(false);
        });
    }
    const handle = () => setPage(getPage());
    const pointerFocus = () => {
      document.documentElement.dataset.focusInput = "pointer";
    };
    const keyboardFocus = (event: KeyboardEvent) => {
      if (["Tab", "ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(event.key)) {
        delete document.documentElement.dataset.focusInput;
      }
    };
    window.addEventListener("hashchange", handle);
    window.addEventListener("pointerdown", pointerFocus, true);
    window.addEventListener("keydown", keyboardFocus, true);
    const stopGamepad = installGamepadNavigation(() => {
      if (getPage() === "create") return;
      const destination = href("create");
      if (destination.startsWith("#")) location.hash = destination;
      else location.assign(destination);
    });
    return () => {
      window.removeEventListener("hashchange", handle);
      window.removeEventListener("pointerdown", pointerFocus, true);
      window.removeEventListener("keydown", keyboardFocus, true);
      health.abort();
      stopGamepad();
      controller.current?.abort();
    };
  }, []);

  useLayoutEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    window.scrollTo(0, 0);
    if (!openingEditor.current) main.current?.focus({ preventScroll: true });
  }, [page]);

  useEffect(() => {
    const name = page === "create"
      ? en ? "Create a skill for an AI agent from a website or text" : "Создать скилл из сайта или текста для ИИ-агента"
      : page === "terms"
      ? en ? "Terms of use" : "Пользовательское соглашение"
      : page === "not-found"
      ? en ? "Page not found" : "Страница не найдена"
      : destinations.find((entry) => entry.id === page)?.[language];
    document.title = name ? `${name} — Skills Toolkit` : "Skills Toolkit";
  }, [en, language, page]);

  function notify(text: string, tone: FeedbackTone = "success") {
    toast[tone](text, { id: text, duration: tone === "error" || tone === "warning" ? 8500 : 4500 });
  }
  function navigate(next: Page) {
    const destination = href(next);
    if (!destination.startsWith("#")) {
      location.assign(destination);
      return;
    }
    location.hash = destination;
    setPage(next);
    window.scrollTo(0, 0);
  }
  async function generate(input: GenerateInput) {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setGeneratedId(undefined);
    setGenerationStage(input.manualText ? "selecting" : "reading");
    setError("");
    try {
      const data = await generateSkill(input, abort.signal, (stage) => {
        if (!abort.signal.aborted) setGenerationStage(stage);
      });
      if (abort.signal.aborted) return;
      setPkg(data);
      setGeneratedId(data.id);
      notify(en ? "Your draft is ready to review and download." : "Черновик готов. Проверьте инструкции и скачайте скилл.");
      if (window.matchMedia("(max-width: 650px)").matches) {
        requestAnimationFrame(() => document.getElementById("result-heading")?.scrollIntoView({ block: "start" }));
      }
    } catch (error) {
      if (!abort.signal.aborted)
        setError(
          error instanceof Error && error.message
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
        en ? "Browser storage is unavailable. Download a ZIP to keep your work." : "Хранилище браузера недоступно. Скачайте ZIP, чтобы сохранить работу.",
        "warning",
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
      else notify(en ? "Skill saved to the library." : "Скилл сохранён в библиотеке.");
    }
  }
  function openPackage(item: SkillPackage) {
    controller.current?.abort();
    setBusy(false);
    setError("");
    setGeneratedId(undefined);
    setPkg(item);
    openingEditor.current = true;
    navigate("create");
    requestAnimationFrame(() => {
      openingEditor.current = false;
      const result = document.getElementById("result-heading");
      result?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 650px)").matches)
        result?.scrollIntoView({ block: "start" });
    });
  }
  function deletePackage(id: string) {
    const latest = readLibrary();
    const index = latest.findIndex((p) => p.id === id);
    if (index < 0) {
      setLibrary(latest);
      return;
    }
    const removed = latest[index];
    if (!persist(latest.filter((p) => p.id !== id))) return;

    toast.info(en ? "Removed from the library." : "Скилл удалён из библиотеки.", {
      id: `deleted-${id}`,
      duration: 8000,
      action: {
        label: en ? "Undo" : "Отменить",
        onClick: () => {
          const items = readLibrary();
          if (items.some((p) => p.id === id)) return;
          if (libraryLimit(items, id) === "full") {
            notify(en ? "Free a library slot before restoring this skill." : "Освободите место в библиотеке, чтобы вернуть скилл.", "warning");
            return;
          }
          items.splice(Math.min(index, items.length), 0, removed);
          if (persist(items)) notify(en ? "Skill restored." : "Скилл восстановлен.");
        },
      },
    });
  }
  const themeLabel = theme === "dark"
    ? en ? "Switch to light theme" : "Включить светлую тему"
    : en ? "Switch to dark theme" : "Включить тёмную тему";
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
        {en ? "Skip to content" : "Перейти к содержимому"}
      </a>
      <header className="site-header" ref={header}>
        <Brand href={href("create")} language={language} route={page} />
        <nav aria-label={en ? "Main navigation" : "Основная навигация"}>
          {destinations.filter(({ id }) => localFeatures || id !== "templates").map((item) => (
            <a
              href={href(item.id)}
              key={item.id}
              aria-current={page === item.id ? "page" : undefined}
              onMouseEnter={() => prefetch(item.id)}
              onFocus={() => prefetch(item.id)}
              onTouchStart={() => prefetch(item.id)}
            >
              {item[language]}
            </a>
          ))}
        </nav>
        <div className="site-header__controls">
          <button
            className="site-setting"
            type="button"
            role="switch"
            aria-checked={theme === "dark"}
            aria-label={en ? "Dark theme" : "Тёмная тема"}
            title={themeLabel}
            onClick={() => {
              const next = theme === "dark" ? "light" : "dark";
              playThemeSound(next);
              changeTheme(next);
            }}
          >
            <Sun size={18} aria-hidden="true" data-show={theme === "light"} />
            <Moon size={18} aria-hidden="true" data-show={theme === "dark"} />
          </button>
          <button
            className="site-setting"
            type="button"
            aria-label={en ? "Переключить на русский" : "Switch to English"}
            lang={en ? "ru" : "en"}
            title={en ? "Переключить на русский" : "Switch to English"}
            onClick={() => changeLanguage(en ? "ru" : "en")}
          >
            {en ? "EN" : "RU"}
          </button>
          <a
            className="library-meter"
            href={href("library")}
            aria-label={en ? `Library, ${library.length} of ${FREE_SLOTS} free slots used` : `Библиотека, занято ${library.length} из ${FREE_SLOTS} бесплатных мест`}
            onMouseEnter={() => prefetch("library")}
            onFocus={() => prefetch("library")}
          >
            {library.length} / {FREE_SLOTS}
          </a>
        </div>
      </header>
      <main id="main" className="main-shell" ref={main} tabIndex={-1}>
        <ScreenBoundary key={page} en={en}>
        <Suspense fallback={<PageSkeleton label={en ? "Loading page" : "Загрузка страницы"} />}>
          {page === "create" ? (
            <>
              <section className="create-heading">
                <h1>{en ? "Create a skill from a website or text" : "Скилл для ИИ-агента из сайта или текста"}</h1>
                <p>{en
                  ? "Paste a link or text. Skills Toolkit drafts your instructions and lists the sources. Review the result and download Markdown or a ZIP for Codex and Claude Code."
                  : "Вставьте ссылку или текст. Skills Toolkit соберёт черновик инструкций и источники. Проверьте результат и скачайте Markdown или ZIP для Codex и Claude Code."}</p>
              </section>
              <div className="workspace">
                <SourceForm
                  busy={busy}
                  onGenerate={generate}
                  onClearError={() => setError("")}
                  onCancel={() => {
                    controller.current?.abort();
                    setBusy(false);
                    notify(en ? "Stopped. Your previous result is still open." : "Сборка остановлена. Предыдущий результат открыт.", "info");
                  }}
                  error={error}
                  mode={mode}
                  language={language}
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
                  language={language}
                  guideHref={href("guide")}
                  generationStage={generationStage}
                  generated={generatedId === pkg.id}
                />
              </div>
            </>
          ) : page === "library" ? (
            <Library items={library} onOpen={openPackage} onDelete={deletePackage} onCreate={() => navigate("create")} language={language} localFeatures={localFeatures === true} />
          ) : page === "templates" ? (
            localFeatures === null ? (
              <PageSkeleton label={en ? "Loading templates" : "Загружаем шаблоны"} />
            ) : (
              <ProductCatalog onOpen={openPackage} language={language} available={localFeatures} />
            )
          ) : page === "guide" ? (
            <Guide onCreate={() => navigate("create")} language={language} showTemplates={localFeatures === true} />
          ) : page === "terms" ? (
            <Terms language={language} />
          ) : (
            <NotFound onCreate={() => navigate("create")} language={language} path={location.pathname === base ? location.hash : location.pathname} />
          )}
        </Suspense>
        </ScreenBoundary>
      </main>
      <Footer language={language} showTemplates={localFeatures === true} />
      {upgrade && (
        <UpgradeDialog
          language={language}
          lastSlot={upgrade === "last-slot"}
          onClose={() => setUpgrade(null)}
          onLibrary={() => {
            setUpgrade(null);
            navigate("library");
          }}
        />
      )}
      <Toaster
        containerAriaLabel={en ? "Notifications" : "Уведомления"}
        className="toolkit-toaster"
        theme={theme}
        closeButton
        visibleToasts={3}
        icons={toastIcons}
        mobileOffset={{ bottom: "max(14px, env(safe-area-inset-bottom))" }}
        toastOptions={{
          className: "toolkit-toast",
          closeButtonAriaLabel: en ? "Dismiss notification" : "Закрыть уведомление",
        }}
      />
    </>
  );
}
