const englishMessages = new Map(Object.entries({
  "Укажите ссылку или вставьте текст страницы.": "Paste a page link or the source text.",
  "Уже выполняются два исследования. Повторите через минуту.": "Two requests are already running. Try again in a minute.",
  "На странице мало доступного текста. Возможно, сайт требует JavaScript или вход. Вставьте текст вручную.": "There’s too little readable text on this page. Try pasting the relevant text.",
  "Для чтения в браузере нужен HTTPS. Укажите HTTPS-адрес или вставьте текст страницы.": "Use an HTTPS address to read the page in your browser, or paste the page text.",
  "Ожидается HTML-страница. Вставьте текст страницы.": "Use a link to a web page or paste its text.",
  "Ожидается HTML-страница. PDF и другие файлы пока не поддерживаются.": "Use a link to a web page. For a PDF or other file, paste the relevant text.",
  "Браузер не смог прочитать этот URL. Откройте конечный адрес страницы после перенаправлений или вставьте текст страницы.": "Your browser couldn’t read this page. Try the final URL after any redirects or paste the page text.",
  "Сайт не ответил вовремя. Повторите запрос или вставьте текст страницы.": "The site took too long to respond. Try again or paste the page text.",
  "Сервер недоступен. Проверьте, запущено ли приложение.": "The server is unavailable. Check that the app is running.",
  "Сайт вернул пустую страницу.": "The site returned an empty page. Try another URL or paste the page text.",
  "Страница слишком большая (лимит 1,5 МБ).": "The page exceeds the 1.5 MB limit. Paste the relevant text.",
  "Страница превышает лимит 1,5 МБ.": "The page exceeds the 1.5 MB limit. Paste the relevant text.",
  "Слишком много перенаправлений.": "The page redirected too many times. Try the final URL or paste the page text.",
  "Сайт вернул редирект без адреса.": "The site redirected without providing a new URL. Try another URL or paste the page text.",
  "Домен указывает на закрытую или служебную сеть.": "The source is on a private or restricted network. Use a public URL or paste the page text.",
  "Сократите название до 120, а фокус до 1500 символов.": "Use up to 120 characters for the skill name and up to 1,500 for what to research.",
  "Вставьте от 80 до 50 000 символов исходного текста.": "Paste 80 to 50,000 characters of source text.",
  "Сократите задачу субагента до 1500 символов.": "Shorten the subagent task to 1,500 characters.",
  "Использован вставленный текст. Страница по URL не загружалась.": "This package uses the text you pasted.",
  "На странице нет подходящих внутренних ссылок. Проанализирована только исходная страница.": "The starting page had no suitable internal links, so it is the only page in the package.",
  "AI-доработка недоступна. Сохранена структурная сборка по источникам.": "AI refinement was unavailable. The source-based package is ready.",
  "редирект за пределы сайта, материал исключён.": "This link redirected to a different site and was skipped.",
  "недостаточно текста": "Too little readable text.",
  "не удалось загрузить": "The page couldn’t be loaded.",
}));

function translate(message: string) {
  const status = /^Сайт ответил HTTP (\d{3})\./.exec(message)?.[1];
  if (status) return `The site returned HTTP ${status}. Try another URL or paste the page text.`;
  return englishMessages.get(message);
}

export function englishGenerationError(message: string) {
  return translate(message)
    ?? "Couldn’t build the skill. Check the page URL, try again, or paste the page text.";
}

export function englishResearchWarning(message: string) {
  const linked = /^(https?:\/\/\S+): (.+)$/.exec(message);
  if (!linked) return translate(message) ?? message;
  const [, url, detail] = linked;
  return `${url} · ${translate(detail) ?? "The page couldn’t be loaded."}`;
}
