import { ArrowRight, ArrowUpRight } from "lucide-react";
import { publicCatalogPath } from "../../../shared/public-templates.ts";
import { Button } from "../atoms/Button.tsx";
import { GuideStepDiagram } from "./GuideStepDiagram.tsx";
import "./Guide.css";

const catalogLink = import.meta.env.BASE_URL + publicCatalogPath;

const copy = {
  ru: {
    title: "Как установить скилл",
    extensionTitle: "Скилл из текущей вкладки",
    extensionInstall: "На компьютере скачайте и распакуйте ZIP. Откройте chrome://extensions, включите режим разработчика и загрузите распакованную папку.",
    extensionUse: "На вкладке с сайтом откройте Skills Toolkit и нажмите «Анализировать страницу». Выберите шаблон и формат агента, проверьте исходный текст и скачайте SKILL.md или ZIP.",
    extensionBuild: "Скачать ZIP для Chromium",
    create: "Открыть конструктор",
    templates: "Выбрать шаблон",
    skillLabel: "Скилл",
    skillMeaning: (
      <>
        Инструкции для повторяемой задачи. Агент находит скилл по имени и
        описанию в <code>SKILL.md</code>. Примеры и источники можно хранить в{" "}
        <code>references/</code>.
      </>
    ),
    agentLabel: "Субагент",
    agentMeaning:
      "Отдельный исполнитель с заданной ролью. Например, основной агент пишет план проверки, а ревьюер сверяет выводы с источниками.",
    firstTask: "От ZIP до первой задачи",
    exportTitle: "Скачайте ZIP",
    exportText: (showTemplates: boolean) => (
      <>
        Создайте скилл{showTemplates && <> или откройте <a href={catalogLink}>шаблон</a></>}.
        Выберите Codex или Claude в меню «Для установки в» и нажмите «Скачать ZIP».
      </>
    ),
    installTitle: "Добавьте скилл в проект",
    installText: (
      <>
        Распакуйте ZIP и откройте <code>README.md</code>. Скопируйте папки в
        корень проекта, сохранив структуру архива и имя файла{" "}
        <code>SKILL.md</code>.
      </>
    ),
    promptTitle: "Дайте агенту задачу",
    promptText:
      "Откройте проект в Codex или Claude Code. Вызовите скилл по имени, добавьте контекст и опишите результат, который хотите получить.",
    platforms: "Пути и команды",
    agentFile: "Файл субагента",
    codexCall: (
      <>
        Введите <code>$&lt;имя-скилла&gt;</code> в запросе. В CLI или расширении
        также можно открыть <code>/skills</code>.
      </>
    ),
    codexAgent: (
      <>
        Субагент наследует доступные скиллы. В{" "}
        <code>developer_instructions</code> указано, какой <code>SKILL.md</code>{" "}
        прочитать для задачи.
      </>
    ),
    claudeCall: (
      <>
        Введите <code>/&lt;имя-скилла&gt;</code> в запросе.
      </>
    ),
    claudeAgent: (
      <>
        Поле <code>skills:</code> загружает перечисленные скиллы при запуске
        субагента. Используйте имя из <code>SKILL.md</code>.
      </>
    ),
    skillDocs: "О скиллах",
    agentDocs: "О субагентах",
    example: "Пример запроса в Codex",
    examplePrompt:
      "Изучи таймлайн сбоя и предложи три возможные причины. Для каждой укажи, что её подтверждает и чего пока не хватает.",
    megaTitle: "Установка Lean Agile Mindset",
    megaInstall: (
      <>
        В <a href={catalogLink}>«Шаблонах»</a> нажмите «Получить мегаскилл»,
        чтобы узнать условия доступа. Получив архив, откройте{" "}
        <code>README.md</code> и перенесите папку{" "}
        <code>lean-agile-mindset</code> целиком в каталог скиллов вашей платформы.
        Встроенный указатель помогает агенту подобрать инструкции.
      </>
    ),
    megaCall: (
      <>
        Вызовите <code>$lean-agile-mindset</code> в Codex или{" "}
        <code>/lean-agile-mindset</code> в Claude Code. Например, попросите
        подобрать способ понять, почему новые пользователи редко завершают
        первую настройку.
      </>
    ),
    megaAlternatives:
      "Отдельные методы можно открыть в редакторе и скачать в ZIP.",
    agentTitle: "Создание скилла для субагента",
    agentSetup: (
      <>
        В конструкторе выберите «Субагенту» и роль исследователя или
        ревьюера. В ZIP для Codex и Claude Code будут папка скилла и отдельный
        файл субагента. Имена и пути ищите в <code>README.md</code>.
      </>
    ),
    agentExample: (
      <>
        Для проверки дайте субагенту небольшую задачу. «Поручи{" "}
        <code>&lt;имя-агента&gt;</code> сверить два вывода с источниками. Пусть
        укажет, какие подтверждены, и даст ссылки». Подставьте имя из архива.
      </>
    ),
    globalTitle: "Установка для всех проектов",
    globalIntro: "Скопируйте папку скилла в домашний каталог вашей платформы.",
    globalAgents: (
      <>
        Для личных субагентов используйте <code>~/.codex/agents/</code> или{" "}
        <code>~/.claude/agents/</code>. Если в определении указан путь
        относительно проекта, обновите его после переноса.
      </>
    ),
    readErrorTitle: "Если не удалось прочитать страницу",
    readErrorText:
      "Выберите «Вставить текст» и скопируйте нужный фрагмент страницы. Это пригодится, если сайт требует входа или блокирует чтение из браузера.",
  },
  en: {
    title: "How to install a skill",
    extensionTitle: "Create a skill from the current tab",
    extensionInstall: "On desktop, download and extract the ZIP. Open chrome://extensions, enable developer mode, and load the extracted folder.",
    extensionUse: "Open Skills Toolkit on a website tab and choose Analyze page. Pick a template and agent format, review the captured text, then download SKILL.md or the ZIP.",
    extensionBuild: "Download the Chromium ZIP",
    create: "Open the builder",
    templates: "Choose a template",
    skillLabel: "Skill",
    skillMeaning: (
      <>
        Instructions for a recurring task. The agent finds a skill by its name
        and description in <code>SKILL.md</code>. You can keep examples and
        sources in <code>references/</code>.
      </>
    ),
    agentLabel: "Subagent",
    agentMeaning:
      "A separate agent with a specific role. Your main agent might plan a review while a subagent checks its findings against the sources.",
    firstTask: "From ZIP to first task",
    exportTitle: "Download the ZIP",
    exportText: (showTemplates: boolean) => (
      <>
        Create a skill{showTemplates && <> or open a <a href={catalogLink}>template</a></>}.
        Choose Codex or Claude under “Install in” and click “Download ZIP.”
      </>
    ),
    installTitle: "Add the skill to your project",
    installText: (
      <>
        Unzip the archive and open <code>README.md</code>. Copy the folders to
        your project root, keeping the archive’s folder structure and the{" "}
        <code>SKILL.md</code> filename.
      </>
    ),
    promptTitle: "Give the agent a task",
    promptText:
      "Open your project in Codex or Claude Code. Call the skill by name, give the agent context, and describe the result you want.",
    platforms: "Paths and commands",
    agentFile: "Subagent file",
    codexCall: (
      <>
        Enter <code>$&lt;skill-name&gt;</code> in your prompt. You can also use{" "}
        <code>/skills</code> in the CLI or IDE extension.
      </>
    ),
    codexAgent: (
      <>
        A subagent inherits the available skills. Its{" "}
        <code>developer_instructions</code> tell it which <code>SKILL.md</code>{" "}
        to read for the task.
      </>
    ),
    claudeCall: (
      <>
        Enter <code>/&lt;skill-name&gt;</code> in your prompt.
      </>
    ),
    claudeAgent: (
      <>
        The <code>skills:</code> field loads those skills when the subagent
        starts. Use the name from <code>SKILL.md</code>.
      </>
    ),
    skillDocs: "Skill docs",
    agentDocs: "Subagent docs",
    example: "A first prompt in Codex",
    examplePrompt:
      "Review the incident timeline and suggest three possible causes. For each one, explain what supports it and what evidence we still need.",
    megaTitle: "Install Lean Agile Mindset",
    megaInstall: (
      <>
        Select “Get MegaSkill” in <a href={catalogLink}>Templates</a> for access details.
        Once you have the archive, open <code>README.md</code> and move the entire{" "}
        <code>lean-agile-mindset</code> folder to your platform’s skills
        directory. Its index helps the agent pick the right instructions.
      </>
    ),
    megaCall: (
      <>
        Call <code>$lean-agile-mindset</code> in Codex or{" "}
        <code>/lean-agile-mindset</code> in Claude Code. For example, ask for a
        method to find out why new users rarely finish setup.
      </>
    ),
    megaAlternatives:
      "You can open individual methods in the editor and download them as a ZIP.",
    agentTitle: "Create a skill for a subagent",
    agentSetup: (
      <>
        In the builder, choose “For a subagent” and select the Researcher or
        Reviewer role. The ZIP for Codex or Claude Code contains a skill folder
        and a subagent file. Open <code>README.md</code> for their names and
        paths.
      </>
    ),
    agentExample: (
      <>
        Try delegating one small task. “Ask <code>&lt;agent-name&gt;</code> to
        check two findings against the sources. Have it say which findings are
        supported and provide links.” Use the agent name from the archive.
      </>
    ),
    globalTitle: "Install across all projects",
    globalIntro:
      "Copy the skill folder to your platform’s skills directory in your home folder.",
    globalAgents: (
      <>
        Use <code>~/.codex/agents/</code> or <code>~/.claude/agents/</code> for
        personal subagents. Update any project-relative paths in the subagent
        definition after moving it.
      </>
    ),
    readErrorTitle: "If a page can’t be read",
    readErrorText:
      "Choose “Paste text” and copy the relevant passage. This can help when the website requires a login or blocks browser access.",
  },
};

export function Guide({
  onCreate,
  language = "ru",
  showTemplates,
}: {
  onCreate: () => void;
  language?: keyof typeof copy;
  showTemplates: boolean;
}) {
  const text = copy[language];
  const name = language === "en" ? "<skill-name>" : "<имя-скилла>";
  const agentName = language === "en" ? "<agent-name>" : "<имя-агента>";
  const steps = [
    { kind: "export", title: text.exportTitle, description: text.exportText(showTemplates) },
    { kind: "folder", title: text.installTitle, description: text.installText },
    { kind: "prompt", title: text.promptTitle, description: text.promptText },
  ] as const;

  return (
    <section
      className="guide install-guide"
      aria-labelledby="install-heading"
      lang={language}
    >
      <header className="install-guide__header">
        <div>
          <h1 id="install-heading">{text.title}</h1>
          <div className="install-guide__actions">
            <Button variant="primary" onClick={onCreate}>
              {text.create}
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
            {showTemplates && <a href={catalogLink}>{text.templates}</a>}
          </div>
        </div>
        <dl className="install-guide__terms">
          <div>
            <dt>{text.skillLabel}</dt>
            <dd>{text.skillMeaning}</dd>
          </div>
          <div>
            <dt>{text.agentLabel}</dt>
            <dd>{text.agentMeaning}</dd>
          </div>
        </dl>
      </header>

      <section className="install-guide__extension" aria-labelledby="install-extension">
        <h2 id="install-extension">{text.extensionTitle}</h2>
        <p>{text.extensionInstall}</p>
        <p>{text.extensionUse}</p>
        <a href="https://sergeybukharev.github.io/skills_toolkit/skills-toolkit-extension.zip">
          {text.extensionBuild}<ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </section>

      <section aria-labelledby="first-task">
        <h2 id="first-task">{text.firstTask}</h2>
        <ol className="install-guide__steps" role="list">
          {steps.map(({ kind, title, description }, index) => (
            <li className="install-guide__step" key={kind}>
              <div className="install-guide__illustration">
                <span className="install-guide__step-number" aria-hidden="true">
                  0{index + 1}
                </span>
                <GuideStepDiagram kind={kind} />
              </div>
              <div className="install-guide__step-text">
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="install-platforms">
        <h2 id="install-platforms">{text.platforms}</h2>
        <div className="install-guide__platforms">
          <section aria-labelledby="codex-install">
            <h3 id="codex-install">Codex</h3>
            <dl>
              <dt>{text.skillLabel}</dt>
              <dd>
                <code>{`.agents/skills/${name}/SKILL.md`}</code>
              </dd>
              <dt>{text.agentFile}</dt>
              <dd>
                <code>{`.codex/agents/${agentName}.toml`}</code>
              </dd>
            </dl>
            <p>{text.codexCall}</p>
            <p>{text.codexAgent}</p>
            <div className="install-guide__docs">
              <a
                href="https://learn.chatgpt.com/docs/build-skills"
                aria-label={`${text.skillDocs} · Codex`}
              >
                {text.skillDocs} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a
                href="https://learn.chatgpt.com/docs/agent-configuration/subagents"
                aria-label={`${text.agentDocs} · Codex`}
              >
                {text.agentDocs} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </section>

          <section aria-labelledby="claude-install">
            <h3 id="claude-install">Claude Code</h3>
            <dl>
              <dt>{text.skillLabel}</dt>
              <dd>
                <code>{`.claude/skills/${name}/SKILL.md`}</code>
              </dd>
              <dt>{text.agentFile}</dt>
              <dd>
                <code>{`.claude/agents/${agentName}.md`}</code>
              </dd>
            </dl>
            <p>{text.claudeCall}</p>
            <p>{text.claudeAgent}</p>
            <div className="install-guide__docs">
              <a
                href="https://code.claude.com/docs/en/skills"
                aria-label={`${text.skillDocs} · Claude Code`}
              >
                {text.skillDocs} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a
                href="https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents"
                aria-label={`${text.agentDocs} · Claude Code`}
              >
                {text.agentDocs} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
        <div className="install-guide__example">
          <h3>{text.example}</h3>
          <blockquote>
            <code>$root-cause-analysis</code> {text.examplePrompt}
          </blockquote>
        </div>
      </section>

      <div className="install-guide__more">
        {showTemplates && (
          <section aria-labelledby="mega-skill-heading">
            <h2 id="mega-skill-heading">{text.megaTitle}</h2>
            <p>{text.megaInstall}</p>
            <p>{text.megaCall}</p>
            <p>{text.megaAlternatives}</p>
          </section>
        )}
        <section aria-labelledby="delegation-heading">
          <h2 id="delegation-heading">{text.agentTitle}</h2>
          <p>{text.agentSetup}</p>
          <p>{text.agentExample}</p>
        </section>
      </div>

      <div className="install-guide__help">
        <details className="install-guide__details">
          <summary>
            {text.globalTitle}
          </summary>
          <p>{text.globalIntro}</p>
          <ul>
            <li>
              Codex <code>~/.agents/skills/</code>
            </li>
            <li>
              Claude Code <code>~/.claude/skills/</code>
            </li>
          </ul>
          <p>{text.globalAgents}</p>
        </details>

        <details className="install-guide__details">
          <summary>
            {text.readErrorTitle}
          </summary>
          <p>{text.readErrorText}</p>
        </details>
      </div>
    </section>
  );
}
