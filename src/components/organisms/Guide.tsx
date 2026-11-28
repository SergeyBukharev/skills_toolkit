import { Button } from "../atoms/Button.tsx";
import "./Guide.css";

export function Guide({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="guide install-guide" aria-labelledby="install-heading">
      <h1 id="install-heading">Установка скиллов</h1>
      <ol className="install-guide__steps">
        <li>
          Выберите Codex или Claude в&nbsp;поле «Экспорт для» и&nbsp;скачайте
          ZIP.
        </li>
        <li>
          Откройте <code>README.md</code> в&nbsp;архиве. Распакуйте папки
          в&nbsp;корень проекта, сохранив их структуру и&nbsp;имя{" "}
          <code>SKILL.md</code>.
        </li>
        <li>
          Откройте проект в&nbsp;агенте и&nbsp;проверьте, что скилл вызывается.
        </li>
      </ol>

      <div className="install-guide__platforms">
        <section aria-labelledby="codex-install">
          <h2 id="codex-install">Codex</h2>
          <dl>
            <dt>Скилл</dt>
            <dd>
              <code>.agents/skills/&lt;имя&gt;/SKILL.md</code>
            </dd>
            <dt>Определение субагента</dt>
            <dd>
              <code>.codex/agents/&lt;имя-агента&gt;.toml</code>
            </dd>
          </dl>
          <p>
            В CLI или расширении откройте <code>/skills</code> или выберите
            скилл через <code>$</code> в запросе.
          </p>
          <p>
            Субагент наследует доступные скиллы. Его{" "}
            <code>developer_instructions</code> указывают, какой{" "}
            <code>SKILL.md</code> прочитать для задачи.
          </p>
          <p className="install-guide__docs">
            <a href="https://learn.chatgpt.com/docs/build-skills">
              Скиллы в Codex
            </a>
            <a href="https://learn.chatgpt.com/docs/agent-configuration/subagents">
              Субагенты в Codex
            </a>
          </p>
        </section>

        <section aria-labelledby="claude-install">
          <h2 id="claude-install">Claude Code</h2>
          <dl>
            <dt>Скилл</dt>
            <dd>
              <code>.claude/skills/&lt;имя&gt;/SKILL.md</code>
            </dd>
            <dt>Определение субагента</dt>
            <dd>
              <code>.claude/agents/&lt;имя-агента&gt;.md</code>
            </dd>
          </dl>
          <p>
            Для ручного вызова введите <code>/&lt;имя-скилла&gt;</code> в
            запросе.
          </p>
          <p>
            Поле <code>skills:</code> в определении субагента загружает
            указанные скиллы при запуске. Используйте имя из{" "}
            <code>SKILL.md</code>.
          </p>
          <p className="install-guide__docs">
            <a href="https://code.claude.com/docs/en/skills">
              Скиллы в Claude Code
            </a>
            <a href="https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents">
              Субагенты в Claude Code
            </a>
          </p>
        </section>
      </div>

      <section
        className="install-guide__delegation"
        aria-labelledby="delegation-heading"
      >
        <h2 id="delegation-heading">Создание скилла для субагента</h2>
        <p>
          В конструкторе выберите роль исследователя или ревьюера и уточните его
          задачу. ZIP для Codex или Claude Code содержит отдельный скилл для
          этой роли и определение субагента. Точные имена и пути указаны в{" "}
          <code>README.md</code> архива.
        </p>
        <p>
          Для проверки попросите основного агента делегировать тестовую задачу
          по имени субагента из архива. «Поручи агенту{" "}
          <code>&lt;имя-агента&gt;</code> проверить, какие выводы подтверждаются
          источниками».
        </p>
      </section>

      <details className="install-guide__details">
        <summary>Установка для всех проектов</summary>
        <p>
          Чтобы использовать папку скилла в нескольких проектах, скопируйте её в
          домашний каталог:
        </p>
        <ul>
          <li>
            Codex <code>~/.agents/skills/</code>
          </li>
          <li>
            Claude Code <code>~/.claude/skills/</code>
          </li>
        </ul>
        <p>
          Для личных субагентов используйте <code>~/.codex/agents/</code> или{" "}
          <code>~/.claude/agents/</code>. Если в определении есть путь
          относительно проекта, обновите его после переноса.
        </p>
      </details>

      <details className="install-guide__details">
        <summary>Если не удалось прочитать страницу</summary>
        <p>
          Выберите «Вставить текст» и&nbsp;скопируйте нужный фрагмент страницы.
          Например, если сайт требует входа или блокирует чтение
          из&nbsp;браузера.
        </p>
      </details>

      <Button variant="primary" onClick={onCreate}>
        Открыть конструктор
      </Button>
    </section>
  );
}
