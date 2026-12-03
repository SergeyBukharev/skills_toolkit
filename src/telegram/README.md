# Telegram-бот из Skills Toolkit

Бот отвечает на текстовые сообщения в личном чате Telegram, используя профиль из `bot.json` и выбранные навыки из `skills/`. Каждый запрос обрабатывается отдельно.

## Запуск

1. Установите [Node.js 22 или новее](https://nodejs.org/en/download) и распакуйте ZIP. Откройте терминал в распакованной папке.
2. Откройте в Telegram [@BotFather](https://t.me/BotFather), отправьте `/newbot` и следуйте подсказкам. Сохраните выданный токен у себя.
3. Создайте [ключ OpenAI API](https://platform.openai.com/api-keys). Выберите доступную вашему проекту текстовую модель с поддержкой Chat Completions, например `gpt-4.1-mini`. Для запросов используется баланс вашего API-проекта. [Модели OpenAI API](https://developers.openai.com/api/docs/models)
4. Создайте файл `.env` из `.env.example`.

   **Windows, PowerShell**

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   **macOS и Linux**

   ```sh
   cp .env.example .env
   nano .env
   ```

5. Заполните в `.env` переменные `TELEGRAM_BOT_TOKEN`, `OPENAI_API_KEY` и `OPENAI_MODEL`. Сохраните файл и запустите бота.

   ```sh
   node --env-file=.env telegram-bot.mjs
   ```

6. Откройте личный чат с новым ботом и отправьте `/myid`. Скопируйте числовой ID в `TELEGRAM_ALLOWED_USER_IDS` в файле `.env`. Для нескольких пользователей укажите их ID через запятую. Остановите бота через `Ctrl+C` и запустите той же командой.
7. Отправьте `/start`, затем задайте вопрос по выбранному навыку.

Пока список `TELEGRAM_ALLOWED_USER_IDS` пуст, доступ к навыкам закрыт. `TELEGRAM_PUBLIC=true` открывает доступ к модели всем пользователям, которые напишут боту в личном чате. Их запросы расходуют баланс вашего OpenAI API-проекта. Храните `.env` отдельно от материалов, которыми делитесь.

## Работа бота и данные

- Оставьте процесс запущенным на компьютере или сервере с интернетом. Закрытие процесса останавливает ответы. Для одного Telegram-токена нужен один запущенный процесс без активного webhook.
- Telegram обрабатывает сообщения и ответы. Скрипт отправляет в OpenAI текст разрешённого запроса, профиль бота и выдержки из выбранных навыков и дополнительных файлов Markdown. Добавляйте в пакет только материалы, которые можно передавать OpenAI и использовать в ответах. [Настройки обработки данных OpenAI API](https://developers.openai.com/api/docs/guides/your-data)
- Бот использует файлы Markdown как текстовый контекст. Команды и ссылки внутри Markdown остаются текстом. Выдержки из длинных файлов ограничены по размеру.

---

# Telegram bot from Skills Toolkit

The bot answers text messages in private Telegram chats using its profile from `bot.json` and the selected skills in `skills/`. It handles each request independently.

## Start the bot

1. Install [Node.js 22 or later](https://nodejs.org/en/download), extract the ZIP, and open a terminal in the extracted folder.
2. Open [@BotFather](https://t.me/BotFather) in Telegram, send `/newbot`, and follow the prompts. Keep the Telegram bot token private.
3. Create an [OpenAI API key](https://platform.openai.com/api-keys). Choose a Chat Completions text model your project can access, such as `gpt-4.1-mini`. Requests are billed to your API project. [OpenAI API model catalog](https://developers.openai.com/api/docs/models)
4. Create `.env` from `.env.example`.

   **Windows, PowerShell**

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   **macOS and Linux**

   ```sh
   cp .env.example .env
   nano .env
   ```

5. Fill in `TELEGRAM_BOT_TOKEN`, `OPENAI_API_KEY`, and `OPENAI_MODEL` in `.env`. Save the file and run the bot.

   ```sh
   node --env-file=.env telegram-bot.mjs
   ```

6. Open a private conversation with the bot and send `/myid`. Add the numeric ID to `TELEGRAM_ALLOWED_USER_IDS` in `.env`. Separate multiple IDs with commas. Stop the process with `Ctrl+C`, then run the same command again.
7. Send `/start`, then ask a question related to a selected skill.

An empty `TELEGRAM_ALLOWED_USER_IDS` list keeps access closed. `TELEGRAM_PUBLIC=true` allows anyone who messages the bot privately to use the model. Their requests are billed to your OpenAI API project. Keep `.env` separate from any files you share.

## Operation and data

- Keep the process running on an internet-connected computer or server. Closing it stops replies. Run one process per Telegram token and leave webhooks disabled for that token.
- Telegram processes messages and replies. The script sends the text of each authorized request to OpenAI together with the bot profile and excerpts from the selected skills and any bundled Markdown references. Only include material you can share with OpenAI and use in replies. [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)
- The bot uses Markdown as text context. Commands and links inside Markdown stay as text. Longer files contribute excerpts within a fixed size limit.
