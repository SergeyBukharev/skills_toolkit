import {
  publicCatalogPath,
  publicTemplateEditorHref,
  publicTemplatePath,
  publicTemplates,
  templateInstructions,
  templateSections,
  type PublicTemplate,
} from "./public-templates.ts";
import { escapeXml } from "./site-metadata.ts";

export const catalogTitle = "Шаблоны скиллов для ИИ-агентов";
export const catalogDescription = "Готовые инструкции для Codex, Claude Code и других ИИ-агентов. Выберите метод для своей задачи, отредактируйте шаблон и скачайте SKILL.md.";

function templateContent(base: string, template: PublicTemplate) {
  const { steps, outcome } = templateInstructions(template);
  return `<main class="site-info">
        <p class="site-info__brand"><a href="${escapeXml(base + publicCatalogPath)}">Шаблоны скиллов</a></p>
        <h1>${escapeXml(template.title)}</h1>
        <p class="site-info__lead">${escapeXml(template.description)}</p>
        <p class="site-info__action"><a href="${escapeXml(publicTemplateEditorHref(base, template.slug))}">Открыть в редакторе</a></p>
        <h2>Порядок работы</h2>
        <ol>${steps.map((step) => `<li>${escapeXml(step)}</li>`).join("")}</ol>
        <h2>Результат</h2>
        <p>${escapeXml(outcome)}</p>
        <p><a href="${escapeXml(base + "guide/")}">Как установить SKILL.md</a></p>
      </main>`;
}

function catalogContent(base: string) {
  return `<main class="site-info">
        <p class="site-info__brand"><a href="${escapeXml(base)}">Skills Toolkit</a></p>
        <h1>${catalogTitle}</h1>
        <p class="site-info__lead">${catalogDescription}</p>
        ${templateSections.map(({ ru }, index) => `
        <section aria-labelledby="templates-${index}">
          <h2 id="templates-${index}">${ru[0]}</h2>
          <div class="site-info__platforms">
            ${publicTemplates.filter(({ sections }) => sections[0] === index).map((template) => `<article>
              <h3><a href="${escapeXml(base + publicTemplatePath(template.slug))}">${escapeXml(template.title)}</a></h3>
              <p>${escapeXml(template.description)}</p>
            </article>`).join("\n")}
          </div>
        </section>`).join("\n")}
      </main>`;
}

export function renderTemplatesDocument(shell: string, base: string, template?: PublicTemplate) {
  const route = template ? publicTemplatePath(template.slug) : publicCatalogPath;
  const url = `__SITE_URL__/${route}`;
  const heading = template ? `${template.title} — ${templateSections[template.sections[0]].ru[0]}` : catalogTitle;
  const title = escapeXml(`${heading} — Skills Toolkit`);
  const description = escapeXml(template?.description ?? catalogDescription);
  const metadata = `<title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ru_RU" />
    <meta property="og:site_name" content="Skills Toolkit" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="__SITE_URL__/og.png" />`;
  return shell
    .replace("<!-- public-template-metadata -->", () => metadata)
    .replace("<!-- public-template-content -->", () => template ? templateContent(base, template) : catalogContent(base));
}
