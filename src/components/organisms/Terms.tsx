import type { Language } from "../../lib/preferences.ts";
import { TermsFire } from "./TermsFire.tsx";
import "./Terms.css";

const copy = {
  ru: {
    title: "Пользовательское соглашение",
    revision: "Редакция от 28 ноября 2026",
    privacy: "Конфиденциальность расширения",
    sections: [
      {
        title: "Что делает сервис",
        text: "Skills Toolkit превращает страницы и вставленный текст в черновики скиллов. Их можно редактировать, сохранять в библиотеке браузера и скачивать в Markdown или ZIP.",
      },
      {
        title: "Источники и файлы",
        text: "Используйте материалы, которые вправе обрабатывать, и соблюдайте условия источников. Список скиллов из JSON читается в браузере. При исследовании сервис обращается к указанному сайту. Если в локальной версии настроен ИИ-провайдер, он может получить тему задачи и выдержки из материалов.",
      },
      {
        title: "Использование результатов",
        text: "Сверяйте черновик с источниками, проверяйте ссылки и разрешения перед запуском агента. Скачивайте копии важных скиллов. Очистка данных сайта в браузере удаляет сохранённую библиотеку.",
      },
      {
        title: "Аналитика сайта",
        text: "Публичный сайт использует Яндекс Метрику и Вебвизор для статистики посещений и изучения взаимодействий с интерфейсом. Запись содержимого полей, черновиков и сохранённых скиллов отключена в Вебвизоре. Метрика может использовать файлы cookie.",
      },
      {
        title: "Расширение Chromium",
        text: "Расширение читает адрес и видимый текст текущей вкладки после команды «Анализировать страницу». Оно обрабатывает данные на устройстве и создаёт файл только по запросу. Проверяйте материалы перед экспортом.",
      },
      {
        title: "Доступ к Pro",
        text: "Сейчас доступен предварительный просмотр Pro. Если появится платный доступ, цена, состав пакета и условия покупки будут указаны перед оплатой.",
      },
    ],
  },
  en: {
    title: "Terms of use",
    revision: "Updated November 28, 2026",
    privacy: "Extension privacy",
    sections: [
      {
        title: "What the service does",
        text: "Skills Toolkit turns web pages and pasted text into skill drafts. You can edit them, save them in your browser library, or download them as Markdown or ZIP.",
      },
      {
        title: "Sources and files",
        text: "Use materials you have permission to process and follow the source’s terms. The browser reads your JSON skill list. Research makes requests to the site you specify. If the local installation has an AI provider configured, it may receive the task topic and source excerpts.",
      },
      {
        title: "Using the results",
        text: "Review drafts against their sources and check links and permissions before running an agent. Download copies of skills you want to keep. Clearing this site’s data in your browser removes the saved library.",
      },
      {
        title: "Website analytics",
        text: "The public site uses Yandex Metrica and Session Replay to count visits and understand how visitors use the interface. Session Replay is configured to mask input contents, drafts, and saved skills. Yandex Metrica may use cookies.",
      },
      {
        title: "Chromium extension",
        text: "The extension reads the current tab’s address and visible text after you choose Analyze page. It processes the data on your device and creates a file when requested. Review the material before exporting.",
      },
      {
        title: "Pro access",
        text: "Pro is currently a preview. If paid access becomes available, the price, package contents, and purchase terms will be shown before payment.",
      },
    ],
  },
};

export function Terms({ language = "ru" }: { language?: Language }) {
  const text = copy[language];
  return (
    <section className="toolkit-terms" aria-labelledby="terms-title">
      <article className="toolkit-terms__document">
        <h1 id="terms-title">{text.title}</h1>
        <time dateTime="2026-11-28">{text.revision}</time>
        <a className="toolkit-terms__privacy" href={`${import.meta.env.BASE_URL}extension-privacy.html`}>{text.privacy}</a>
        <div className="toolkit-terms__sections">
          {text.sections.map(({ title, text }, index) => (
            <details key={index} name="toolkit-terms">
              <summary>{title}</summary>
              <p>{text}</p>
            </details>
          ))}
        </div>
      </article>
      <TermsFire language={language} documentTitle={text.title} sections={text.sections} />
    </section>
  );
}
