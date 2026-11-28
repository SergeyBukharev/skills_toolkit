# Skills Toolkit для Chrome Web Store

## Установка в браузере

1. Скачайте и распакуйте [skills-toolkit-extension.zip](../../dist-extension-store/skills-toolkit-extension.zip).
2. В настольном Chrome 109 или новее либо в совместимом Chromium откройте `chrome://extensions/` и включите **Режим разработчика**.
3. Нажмите **Загрузить распакованное расширение** (**Load unpacked**) и выберите распакованную папку, в которой лежит `manifest.json`.
4. Откройте меню **Расширения** на панели браузера и выберите Skills Toolkit. Для быстрого доступа можно закрепить значок. [Справка Chrome по локальной установке](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

## Как пользоваться

1. Откройте веб-страницу и нажмите значок Skills Toolkit. Если окно открылось на английском, нажмите **RU**. Выберите **Анализировать страницу**.
2. В разделе **Проверить или вставить текст** отредактируйте извлечённый текст или вставьте свой, если вкладка недоступна для анализа. Снимите флажок **Добавить адрес страницы**, чтобы убрать адрес из результата.
3. Выберите шаблон или опишите задачу вручную. В поле **Агент** выберите Codex, Claude Code или универсальный формат.
4. Нажмите **Создать скилл**, проверьте предпросмотр и скачайте `SKILL.md` или ZIP с файлами скилла и источниками. ZIP сохраняет расположение файлов для выбранного агента.

## Публикация в Chrome Web Store

1. Войдите в аккаунт разработчика с включённой двухэтапной аутентификацией. Для первой публикации зарегистрируйте аккаунт разработчика. [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/), [регистрация](https://developer.chrome.com/docs/webstore/register), [двухэтапная аутентификация](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification).
2. Нажмите **Add new item** и загрузите ZIP из раздела установки целиком. Внутри архива `manifest.json` лежит в корне. Для обновления существующей карточки увеличьте версию в манифесте, пересоберите ZIP и загрузите его во вкладке **Package**. [Первичная загрузка](https://developer.chrome.com/docs/webstore/publish#upload-your-item), [обновление расширения](https://developer.chrome.com/docs/webstore/update#uploading-an-updated-zip-file).
3. Во вкладке **Store Listing** заполните описание, добавьте изображения и ссылки из разделов ниже. Во вкладке **Privacy** укажите назначение расширения, разрешения и обработку данных. Во вкладке **Distribution** выберите видимость и страны публикации. В **Test instructions** вставьте шаги проверки ниже.
4. Нажмите **Submit for Review**. В диалоге выберите, опубликуется ли расширение автоматически после проверки или вы выпустите его вручную. [Отправка на проверку](https://developer.chrome.com/docs/webstore/publish#publish-item).

## Карточка расширения

**Название** — Skills Toolkit

**Краткое описание** — Превратите текущую вкладку в Markdown-скилл для Codex, Claude Code и других агентов. Выберите шаблон и скачайте результат.

**Описание** — Откройте Skills Toolkit на вкладке с сайтом и нажмите «Анализировать страницу». Проверьте извлечённый текст и источник, выберите подходящий шаблон и формат агента. Скачайте `SKILL.md` или ZIP с инструкциями и источниками. Расширение обрабатывает страницу на устройстве и читает её по вашей команде.

**Short description** — Turn the current tab into a Markdown skill for Codex, Claude Code, and other agents.

**Description** — Open Skills Toolkit on a website tab and choose Analyze page. Review the captured text and source, pick a task template and agent format, and download `SKILL.md` or a ZIP with instructions and sources. The extension processes the page on your device when you request it.

**Сайт** — [Skills Toolkit](https://sergeybukharev.github.io/skills_toolkit/)

**Конфиденциальность** — [Политика расширения](https://sergeybukharev.github.io/skills_toolkit/extension-privacy.html)

**Поддержка** — [Сергей Бухарев в Telegram](https://t.me/ultraproduct)

## Графика для карточки

- Значок 128 × 128 находится в ZIP по пути `icons/icon-128.png`.
- [Скриншот окна расширения, 1280 × 800](screenshot-1280x800.png).
- [Промобаннер, 440 × 280](promo-440x280.png). [Требования к изображениям](https://developer.chrome.com/docs/webstore/images).

## Вкладка Privacy

- **Single purpose.** Turn the page the user chooses into a reusable Markdown skill for an AI agent.
- **activeTab.** Grants temporary access to the selected website tab so the user can analyze it from the popup.
- **scripting.** Reads the visible text and headings of that page after the Analyze page action. It runs code bundled with the extension.
- **Remote code.** Выберите **No**. Код расширения входит в ZIP.
- **Data handling.** Website content and the active page address are read and processed on the device. The user can review them before exporting a local Markdown or ZIP file. The extension sends no captured page data to the developer, an AI provider or an analytics service. Укажите обработку содержимого сайта и адреса активной страницы в панели разработчика. Для поля **Privacy policy URL** скопируйте [адрес политики расширения](https://sergeybukharev.github.io/skills_toolkit/extension-privacy.html). [Справка по вкладке Privacy](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [правила обработки данных](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

## Проверка для модерации

1. Open a public web page with text, such as `https://example.com/`.
2. Open Skills Toolkit from the browser toolbar. If the popup opens in Russian, click **EN**. Click **Analyze page** and confirm that the popup shows the page title and captured text.
3. Pick a template, click **Create skill**, then download `SKILL.md` or a ZIP.

The test works without an account or credentials.

## Пересборка архива

Запустите в корне репозитория.

```powershell
npm ci
npm run package:extension
```

Готовый ZIP появится в `dist-extension-store/skills-toolkit-extension.zip`.
