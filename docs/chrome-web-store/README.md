# Skills Toolkit для Chrome Web Store

## Пакет

```powershell
npm ci
npm run package:extension
```

Загрузите `dist-extension-store/skills-toolkit-extension.zip` в [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/). Пакет предназначен для проверки Google. [Правила загрузки](https://developer.chrome.com/docs/webstore/publish).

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

- Значок 128 × 128 находится в `dist-extension/icons/icon-128.png` и входит в ZIP.
- [Скриншот окна расширения, 1280 × 800](screenshot-1280x800.png).
- [Промобаннер, 440 × 280](promo-440x280.png). [Требования к изображениям](https://developer.chrome.com/docs/webstore/images).

## Вкладка Privacy

- **Single purpose.** Turn the page the user chooses into a reusable Markdown skill for an AI agent.
- **activeTab.** Grants temporary access to the selected website tab so the user can analyze it from the popup.
- **scripting.** Reads the visible text and headings of that page after the Analyze page action. It runs code bundled with the extension.
- **Data handling.** Website content and the active page address are read and processed on the device. The user can review them before exporting a local Markdown or ZIP file. The extension sends no captured page data to the developer, an AI provider or an analytics service. Disclose the local handling of website content and the current page address in the dashboard. [Руководство по данным пользователей](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

## Проверка для модерации

1. Откройте любую обычную HTTP(S) страницу с текстом, например `https://example.com/`.
2. Откройте Skills Toolkit и нажмите Analyze page.
3. Убедитесь, что в окне появились название и текст текущей страницы. Выберите шаблон и скачайте Markdown или ZIP.

Регистрация и учётные данные для проверки не требуются.
