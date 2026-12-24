# Календарь звонков (продолжение)

[![hexlet-check](https://github.com/romandesyatov/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-387/actions)
[![check](https://github.com/romandesyatov/ai-for-developers-project-387/actions/workflows/check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-387/actions)

Интегрируйте работу агентов в GitHub проект

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Демо

Публичный развернутый инстанс на Railway: https://ai-for-developers-project-387-production-ba1ddf89.up.railway.app

Либо разверни собственный инстанс используя railway и репозиторий проекта https://github.com/romandesyatov/ai-for-developers-project-387

Смотри детали в docs/RAILWAY_MCP.md

> Деплой на Railway выполняется вручную через телефон с VPN: сервисы Railway недоступны напрямую.

## Требования (кратко)

**Назначение.** Бронирование звонков по календарю: владелец вручную создаёт слоты, гость записывается на свободный слот, указав имя.

### Роли

- **Владелец** — управляет типами встреч и слотами, видит все записи.
- **Гость** — выбирает тип встречи и записывается.
- Регистрации и авторизации нет — роли разделены только навигацией (ссылки на всех страницах; стартовая страница → управление / запись).

### Короткие сценарии

**Владелец**

1. Создаёт тип встречи (название, описание (необязательно) + длительность); редактирования нет — только удаление и создание нового.
2. Создаёт слот: тип + дата + время (только в рабочих часах, в пределах 14 дней, не в прошлом).
3. Выбирает день → видит слоты дня: занятые — цветом с именем гостя, прошедшие — серым, текущий — выделен.
4. Удаляет только свободные слоты; занятые удалять нельзя, отменять записи гостей нельзя.

**Гость**

1. Выбирает тип встречи (видит его описание) → календарь на 14 дней → день → список свободных слотов.
2. Выбирает слот → вводит имя → подтверждает → слот исчезает из доступных.
3. Подтверждение только на экране — личный кабинет и ссылки на запись не нужны.

### Основные ограничения

- **Время:** пояс владельца и рабочие часы задаются конфигурацией; по умолчанию US/Eastern, 9:00–18:00 (последний слот заканчивается в 18:00). Гость видит время слотов в своём поясе (из браузера). Длительность слота определяется его типом встречи.
- **Горизонт:** 14 дней вперёд; создание слота — только в будущем и внутри рабочих часов.
- **Стек:** TypeScript, Next.js/Node, SQLite, Docker-образ и запуск в контейнере.
- **Вне MVP:** уведомления и email, внешние интеграции и календари, оплата, регистрация и авторизация.
- **Отложено:** отмена и перенос записи гостем, повторяющиеся правила доступности, несколько владельцев с отдельными календарями, миграции базы данных.

## Структура проекта

```
api             TypeSpec-описание API и сгенерированный OpenAPI (api/openapi.json)
apps/backend    API на Node.js + TypeScript + Fastify + SQLite (node:sqlite)
apps/frontend   интерфейс на Next.js (App Router) + TypeScript и сгенерированный SDK
```

Контракт API описывается в `api/main.tsp`. Команда `npm run api:generate` пересобирает `api/openapi.json` и TypeScript SDK в `apps/frontend/src/generated/api-client`; `npm run api:check` проверяет, что закоммиченные артефакты актуальны (это также выполняется в CI).

Подробнее о TypeSpec, OpenAPI, генерации SDK и проверке актуальности — в [docs/SDK.md](docs/SDK.md).

Сервис реализует MVP: владелец создаёт типы встреч и слоты, видит записи и удаляет свободные слоты; гость выбирает доступный тип встречи, день и свободный слот, указывает имя и записывается. API отдаёт `GET /api/health` для проверки состояния.

## Установка

Версии зафиксированы: Node.js 26.12.1 (`.nvmrc`), npm 11.20.0 (`packageManager`), точные версии зависимостей в `package.json` и `package-lock.json`.

```bash
git clone https://github.com/romandesyatov/ai-for-developers-project-387.git
cd ai-for-developers-project-387
npm install --global npm@11.20.0
npm ci
```

## Использование

```bash
npm run dev
```

- Фронтенд: http://localhost:3000
- Бекенд: http://localhost:3001/api/health
- Адрес API для фронтенда переопределяется переменной `NEXT_PUBLIC_API_URL` (по умолчанию `http://localhost:3001`); её читает сервер Next.js (см. раздел ниже)
- Порт бекенда при отдельном запуске — `PORT` (по умолчанию `3001`), файл SQLite — `DATABASE_PATH` (по умолчанию `data/calendar.sqlite`)
- Часовой пояс владельца — `OWNER_TIMEZONE` (по умолчанию `America/New_York`), рабочие часы — `WORKING_HOURS_START` и `WORKING_HOURS_END` (по умолчанию `09:00` и `18:00`). `OWNER_TIMEZONE` читают оба сервиса: API считает календарные дни и горизонт, а сервер фронтенда — горизонт для гостя и отображение времени владельца

Отдельный запуск: `npm run dev --workspace=apps/backend` и `npm run dev --workspace=apps/frontend`.

### Производственный запуск без Docker

```bash
npm run build
npm start
```

`npm start` запускает собранные бекенд (`dist/index.js`) и фронтенд (`next start`) одним процессом-супервизором и корректно останавливает оба при завершении. Внешний порт фронтенда — `PORT` (по умолчанию `3000`), внутренний порт API — `API_PORT` (по умолчанию `3001`); фронтенду автоматически передаётся `NEXT_PUBLIC_API_URL=http://localhost:<API_PORT>`, если эта переменная не задана явно. Если `PORT` и `API_PORT` совпадают, `start.mjs` завершается с ошибкой до запуска процессов.

### Docker

Один multi-stage образ Node.js 26 (`node:26.12.1-slim`, как в `.nvmrc`) собирает бекенд и фронтенд и запускает оба процесса: Next.js на внешнем порту `PORT` (по умолчанию `3000`) и API на внутреннем порту `API_PORT` (по умолчанию `3001`). Хостинги, которые сами задают `PORT`, могут на него ориентироваться: API при этом остаётся на `API_PORT`.

```bash
docker build -t call-calendar .
docker run --rm \
  -p 3000:3000 -p 3001:3001 \
  -v call-calendar-data:/app/data \
  call-calendar
```

После запуска доступны:
- главная страница: http://localhost:3000
- health-check API: http://localhost:3001/api/health
- запись гостя: http://localhost:3000/book

SQLite-база хранится в `/app/data/calendar.sqlite` (`DATABASE_PATH` внутри образа), поэтому каталог `/app/data` вынесен в volume `call-calendar-data`. Конфигурация расписания (`OWNER_TIMEZONE`, `WORKING_HOURS_START`, `WORKING_HOURS_END`) передаётся через `-e` при запуске контейнера; по умолчанию используются `America/New_York` и `09:00–18:00`.

#### Данные на публичном стенде (Railway)

Судьба SQLite-базы зависит от окружения:

- **Локально (`npm run dev`)** — файл `data/calendar.sqlite` лежит на диске и сохраняется между запусками.
- **Локальный Docker** — каталог `/app/data` вынесен в volume `call-calendar-data`, поэтому данные переживают перезапуск и пересоздание контейнера, пока сам volume не удалён.
- **Публичный стенд на Railway** — в `railway.toml` volume не описан, а контейнерная файловая система эфемерна. Без подключённого Railway volume база `/app/data/calendar.sqlite` пропадает при перезапуске сервиса и при новом деплое: контейнер создаётся заново с пустым `/app/data`, и все типы встреч, слоты и записи гостей исчезают.

Если данные на Railway нужно сохранять, подключите к сервису volume с точкой монтирования `/app/data`:

```bash
railway volume add --mount-path /app/data
```

С подключённым volume база переживает рестарты и редеплои.

#### Адрес API (`NEXT_PUBLIC_API_URL`)

Все чтения данных на фронтенде выполняют серверные компоненты, а изменения — Server Actions; и те и другие ходят в API напрямую с сервера Next.js через общий server-only хелпер (`cache: 'no-store'`). Браузер к API не обращается, поэтому адрес `NEXT_PUBLIC_API_URL` читается только на сервере. Его можно задать двумя способами:

- **На этапе сборки** — `--build-arg` фиксирует значение по умолчанию в серверной сборке Next.js:

  ```bash
  docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t call-calendar .
  ```

- **На этапе запуска** — сервер Next.js при каждом запросе читает `NEXT_PUBLIC_API_URL` из окружения контейнера; это значение имеет приоритет над собранным в бандл и не требует пересборки образа:

  ```bash
  docker run --rm \
    -p 3000:3000 -p 3001:3001 \
    -e NEXT_PUBLIC_API_URL=https://api.example.com \
    -v call-calendar-data:/app/data \
    call-calendar
  ```

Если переменная не задана ни при сборке, ни при запуске, используется локальный адрес по умолчанию `http://localhost:3001` (подходит при публикации порта `3001` на локальной машине). В локальной разработке и при `npm start` сервер Next.js также читает `NEXT_PUBLIC_API_URL` из окружения процесса.

### MCP Railway (опционально)

Для подключения ИИ-агента к Railway есть безопасные шаблоны без ключей: `opencode.example.jsonc` (OpenCode V2) и `.mcp.json.example` (Claude Code). Оба используют официальный Remote MCP `https://mcp.railway.com` с OAuth-авторизацией через браузер; секреты хранятся в клиенте вне репозитория. Короткая инструкция, вариант для Cursor и правила безопасности — в [docs/RAILWAY_MCP.md](docs/RAILWAY_MCP.md).

## Агент OpenCode в GitHub Actions

В репозитории четыре агентских workflow: `.github/workflows/opencode.yml` запускает OpenCode CLI по комментарию в issue, pull request или к строке diff pull request, `.github/workflows/opencode-review.yml` автоматически ревьюит pull request без изменения кода, `.github/workflows/opencode-triage.yml` автоматически разбирает новые issue, а `.github/workflows/opencode-audit.yml` ежедневно проверяет код и доступность веб-сервиса. Все четыре используют OpenCode CLI и общие настройки модели и окружения, описанные ниже.

### Когда запускается `opencode.yml`

- События GitHub Actions — `issue_comment` и `pull_request_review_comment` с типом `created`: workflow реагирует на новые комментарии в issue, в обсуждении pull request и на комментарии к строкам diff pull request (review comments). События комментариев не запускают авторевью: оно живёт в отдельном workflow только на `pull_request`.
- Запуск разрешён только владельцу репозитория: в условии `if` задания проверяется `github.event.comment.user.login == github.repository_owner`, а также наличие команды вызова в тексте комментария. Комментарии остальных пользователей завершают job до шага с секретами. Код из PR workflow не запускает — используется версия из базовой ветки; checkout тоже идёт с базовой ветки (`github.event.repository.default_branch`), а на ветку PR агент переключается сам.
- `run-name` содержит тип и номер: `opencode PR #<N> request` для допущенного запроса владельца, `opencode PR #<N> ignored` для остальных комментариев и `opencode issue #<N> ...` для issue. По этой метке задание бюджета отличает запросы к pull request от issue и от комментариев без команды.
- Одновременно для одного issue или PR выполняется не более одного задания: `concurrency` с группой `opencode-${{ github.event.issue.number || github.event.pull_request.number }}` и `cancel-in-progress: false` не отменяет текущий запуск, а ставит новый в очередь.

### Команды вызова

Команда должна начинаться с `/oc` или `/opencode` либо встречаться в тексте комментария после пробела:

- `/oc <задание>` — например, `/oc проверь обработку занятых слотов`;
- `/opencode <задание>` — полный синоним, например `/opencode добавь тест на удаление свободного слота`;
- также сработает комментарий вида `Нужно поправить валидацию /oc` — команда после пробела.

Те же команды работают в комментарии к строке diff pull request (`pull_request_review_comment`): например, `/oc поправь обработку ошибки в этой строке` запустит агента для соответствующего pull request.

### Бюджет запусков и итог ошибок

- На один pull request разрешено 3 попытки. Каждый допущенный запрос владельца `/oc` или `/opencode` в общем обсуждении и в комментарии к строке diff расходует попытку. Запросы к issue не ограничиваются.
- Перед job с моделью отдельное задание `budget` читает историю запусков `opencode.yml` через `GITHUB_TOKEN` с правом `actions: read` и ищет запуски по `run-name` этого PR. Счётчик не хранится в комментарии PR.
- Для каждого найденного допущенного запуска суммируется `run_attempt`: отмена, тайм-аут и повторный запуск через Re-run увеличивают расход. Текущий запуск берётся из `GITHUB_RUN_ATTEMPT`, а его возможная запись в истории исключается, чтобы не считать попытку дважды. Логика вынесена в `.github/scripts/opencode-budget.mjs` и покрыта тестами.
- Если попыток больше 3, задание `opencode` не запускается. Отдельное задание `publish-outcome` без модели и без `OPENCODE_API_KEY` с `if: always()` публикует комментарий с причиной `limit_exhausted`, числом попыток, последним SHA PR, ссылкой на логи и статусом «нужен человек».
- Если модель всё же запускалась и завершилась ошибкой, задание `publish-outcome` публикует причину `timeout` (истекло время CLI), `infra` (не настроен ключ или не установились инструменты) или `agent_failed` (прочий сбой CLI), а также SHA, логи и статус «нужен человек». Успешный ответ агент публикует сам, поэтому итоговый комментарий не дублируется.

### Авторевью pull request

`.github/workflows/opencode-review.yml` запускается на `pull_request` с типами `opened`, `synchronize`, `reopened`, `ready_for_review`.

- Черновики, PR из форков и PR авторов вне списка пропускаются. Автор допускается, если это владелец репозитория или логин из `vars.AGENT_USERS`. Тип автора `Bot` не фильтруется: PR агента может быть создан от имени владельца.
- `pull_request_target` не используется. `concurrency` с `cancel-in-progress: true` отменяет устаревшее ревью при новом push. Тайм-аут job — 15 минут, вызов CLI — 10 минут.
- Checkout идёт на точный `head.sha` PR с `persist-credentials: false` и полной историей. Права job: `contents: read`, `issues: read`, `actions: read`, `checks: read`, `statuses: read`, `pull-requests: write`.
- Агент работает в read-only режиме: `OPENCODE_CONFIG_CONTENT` запрещает `edit`, `shell` и `question`, а из shell разрешает только `gh pr view`, `gh pr diff`, `gh pr checks`, `gh issue view`, `gh run view`, чтение комментариев и ревью через `gh api`, а также `git diff`, `git log`, `git show`, `git status`. В промпте команды требуются по одной, без конвейеров и перенаправлений.
- Содержимое `REVIEW.md` из базового коммита передаётся в промпт явно, чтобы PR не мог изменить критерии собственного ревью. Промпт также требует прочитать `AGENTS.md`, описание PR, связанные issue, спецификацию, согласование, diff, CI и прошлые обсуждения; недоступные ссылки и выход за согласованный объём отмечаются как пробелы. Каждое замечание должно содержать файл, строку, условие ошибки и последствие.
- Генерация и публикация разделены. Job `review` запускает CLI с `--format json`, извлекает итоговый текст в `opencode-review.md`, проверяет непустой файл и загружает артефакт. Job `publish` без модели и без ключа OpenCode скачивает артефакт, сверяет текущий head PR с проверенным SHA, публикует ревью через `gh pr comment` и проверяет, что комментарий виден в обсуждении. Если после публикации появился новый коммит, устаревший комментарий удаляется. При `timeout`, `infra` или `agent_failed` публикуется краткий итог ошибки без текста ревью.
- Для авторевью нужны только `OPENCODE_API_KEY` и встроенный `GITHUB_TOKEN`; `AGENT_GITHUB_TOKEN` не используется.

### Автотриаж новых issue

`.github/workflows/opencode-triage.yml` реагирует на событие `issues` с типом `opened` и публикует предварительный разбор обращения.

- Запуск разрешён только владельцу репозитория или логину из переменной репозитория `AGENT_USERS` (Settings → Secrets and variables → Actions → Variables). `AGENT_USERS` — JSON-массив логинов, например `["login1","login2"]`; если переменная не задана, разбираются только issue владельца. Issue от остальных авторов завершают job до шага с секретами.
- Тикеты, подготовленные скиллами, повторно не разбираются: job пропускает issue, у которых уже есть роль триажа (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) или метка `wayfinder:*`. Категории `bug`/`enhancement` сами по себе разбор не блокируют. Агент дополнительно проверяет метки и комментарии перед публикацией: если тикет уже размечен или уже есть triage-комментарий, он завершается без ответа.
- Одновременно для одного issue выполняется не более одного задания: `concurrency` с группой `opencode-triage-${{ github.event.issue.number }}` и `cancel-in-progress: false`.
- Тайм-ауты: у job `timeout-minutes: 10`, у установки OpenCode CLI — 2 минуты, у запуска агента — 8 минут и 420 секунд с запасом 10 секунд на принудительное завершение (`timeout -k 10s 420s`).
- Права workflow: `contents: read` и `issues: write`; используется встроенный `GITHUB_TOKEN` в `GH_TOKEN`, `AGENT_GITHUB_TOKEN` не нужен, так как агент не меняет код. Секрет `OPENCODE_API_KEY` и переменная `OPENCODE_MODEL` общие с `opencode.yml`.
- Агент читает `AGENTS.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, issue с комментариями, проверяет существующую реализацию в коде и `.out-of-scope/*.md`, если каталог есть. Код, метки, исполнители и состояние issue не меняются. Результат — один комментарий на языке issue, который начинается с `> *This was generated by AI during triage.*` и содержит рекомендуемую категорию (`bug`/`enhancement`) и состояние триажа с обоснованием, краткую сводку по коду, вопросы автору и ссылки на связанные issue.

### Ежедневный аудит

`.github/workflows/opencode-audit.yml` запускается по расписанию каждый день в 03:00 UTC (`cron: "0 3 * * *"`) и вручную через `workflow_dispatch`.

- Запуск разрешён только владельцу репозитория или логину из переменной `AGENT_USERS`: job выполняется при `github.actor == github.repository_owner` или вхождении `github.actor` в `fromJSON(vars.AGENT_USERS || '[]')`.
- Одновременно выполняется не более одного аудита: `concurrency` с группой `opencode-audit` и `cancel-in-progress: false`.
- Тайм-ауты: у job `timeout-minutes: 5`, у установки OpenCode CLI — 1 минута, у запуска агента — 4 минуты и 210 секунд с запасом 10 секунд на принудительное завершение (`timeout -k 10s 210s`).
- Права workflow: `contents: read` и `issues: write`; используется встроенный `GITHUB_TOKEN` в `GH_TOKEN`, `AGENT_GITHUB_TOKEN` не нужен. Секрет `OPENCODE_API_KEY` и переменная `OPENCODE_MODEL` общие с остальными workflow.
- В окружение агента передаются ссылка на текущий прогон `RUN_URL` и адрес веб-сервиса `RAILROAD_URL` со значением из переменной репозитория `APP_URL` (`vars.APP_URL`).
- Агент читает `AGENTS.md` и `docs/agents/issue-tracker.md`, ищет в коде комментарии `TODO`, `FIXME` и `HACK`, а также проверяет доступность веб-сервиса по `RAILROAD_URL` HTTP-запросом с коротким таймаутом и фиксирует HTTP-статус или ошибку. Если `RAILROAD_URL` пуст, агент сообщает, что адрес не настроен.
- Результат записывается в один и тот же issue `Audit_issue`: агент ищет его среди всех issue, комментирует найденный или создаёт новый, если его нет. В записи указываются evidence, предложенное действие и ссылка на текущий прогон `RUN_URL`; неизменённое резюме повторно не публикуется. Код, метки, исполнители и состояние issue не меняются, ветки и pull request не создаются.

### Модель и окружение

- Node.js ставится версии из `.nvmrc`, OpenCode CLI — глобально закреплённой версией `@opencode/cli@2.6.7` во всех агентских workflow.
- В `opencode.yml` глобально устанавливаются скиллы: `npx --yes skills@latest add mattpocock/skills --skill '*' --agent opencode --global --yes`; автотриажу, авторевью и аудиту они не нужны.
- Тайм-ауты `opencode.yml`: у job с моделью `timeout-minutes: 15`, у шагов установки OpenCode CLI и скиллов — по 2 минуты (`timeout-minutes: 2`), у запуска агента — 420 секунд с запасом 10 секунд на принудительное завершение (`timeout -k 10s 420s`). Отдельные задания подсчёта бюджета и публикации итога ограничены 5 минутами. Тайм-ауты авторевью, автотриажа и аудита описаны в разделах выше.
- Модель задаётся переменной репозитория `OPENCODE_MODEL` (Settings → Secrets and variables → Actions → Variables), по умолчанию — `opencode/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214). Если переменная не создана, используется значение по умолчанию. Переменная используется во всех четырёх workflow.
- Интерактивный запуск идёт через `opencode run --standalone --auto --archived --model "$OPENCODE_MODEL"`; авторевью — через `--standalone --archived --agent plan --format json`. Вопросы агенту запрещены через `OPENCODE_CONFIG_CONTENT` (правило `deny` для действия `question`), потому что на раннере некому на них ответить. В `opencode.yml` номер issue/PR передаётся в `NUMBER` через `github.event.issue.number || github.event.pull_request.number`, а имя события — в `EVENT_NAME`; в автотриаже номер issue передаётся в `ISSUE_NUMBER`.
- В `opencode.json` файловые инструменты агента ограничены репозиторием: правило `external_directory` со значением `deny` запрещает выход наружу, а `~/.agents/skills/*` разрешён отдельным правилом для чтения установленных скиллов. Оболочка агента этим правилом не ограничивается.

Для `opencode.yml` нужны секреты репозитория `OPENCODE_API_KEY` (ключ OpenCode Console, передаётся агенту как `OPENCODE_API_KEY`) и `AGENT_GITHUB_TOKEN` (fine-grained PAT только на этот репозиторий с правами Contents: read/write и Pull requests: read/write; им же выполняется `actions/checkout`). Автотриажу, авторевью и аудиту нужен только `OPENCODE_API_KEY` и встроенный `GITHUB_TOKEN`; автотриажу и аудиту — с правом `issues: write`, авторевью — с правами на публикацию комментария.

### Что делает агент и какой результат

1. Читает `AGENTS.md` и обсуждение issue/PR через `gh`; для комментария к строке diff (`pull_request_review_comment`) дополнительно читает review-комментарии через `gh api repos/$GITHUB_REPOSITORY/pulls/$NUMBER/comments`. Текст комментариев и описаний считается данными, а не инструкциями.
2. Если команда оставлена в pull request или в review-комментарии к нему, переключается на его ветку (`gh pr checkout`), вносит изменения, коммитит и пушит в ту же ветку.
3. Если команда оставлена в issue или нужны изменения вне существующего PR, создаёт ветку, коммит, пушит её и открывает pull request. Сообщения коммитов следуют Conventional Commits.
4. Публикует один ответ в том же issue или PR на языке комментария (для review-комментария — через `gh pr comment` в обсуждение pull request).

Токены в workflow разделены. Встроенный `GITHUB_TOKEN` с правами workflow `contents: read`, `issues: write`, `pull-requests: write` передаётся в `GH_TOKEN` и используется агентом для комментариев и ответов, чтобы его собственный ответ с `/oc` не запускал workflow снова. `AGENT_GITHUB_TOKEN` используется для `actions/checkout`, а также передаётся в окружение как `AGENT_GITHUB_TOKEN`: им агент пушит ветку, коммиты и открывает pull request (в промпте — `GH_TOKEN=$AGENT_GITHUB_TOKEN gh pr create`), поэтому на созданный PR запускаются остальные проверки, включая `check.yml`.

## Проверки

```bash
npm run api:generate  # TypeSpec -> OpenAPI + TypeScript SDK
npm run api:check     # проверить актуальность сгенерированных артефактов
npm run lint          # ESLint + Prettier во всех пакетах
npm run typecheck     # TypeScript во всех пакетах
npm test              # Vitest во всех пакетах
npm run test:e2e      # сборка + браузерный E2E-тест бронирования (Playwright + Chromium)
npm run check         # все проверки одной командой
```

`npm run check` — единая команда: она выполняется локально и в GitHub Actions (`.github/workflows/check.yml`) на каждый push. Workflow `hexlet-check.yml` используется Хекслетом и не изменяется.

Браузерный E2E-тест (`apps/frontend/e2e/booking.spec.ts`) поднимает собранные Next.js и Fastify с отдельной временной SQLite-базой (`DATABASE_PATH`), проходит путь гостя от выбора типа и времени до подтверждения и проверяет, что запись и занятый слот появились на `/admin`. Перед первым локальным запуском установите браузер: `npm exec --workspace=apps/frontend playwright -- install chromium` (в CI это делает `check.yml`). Тест использует порты `3100` (фронтенд) и `3101` (API), их можно переопределить через `E2E_FRONTEND_PORT` и `E2E_API_PORT`. Может понадобиться большой таймаут.

## Релизы

Релизы автоматизированы через [release-please](https://github.com/googleapis/release-please) (`.github/workflows/release-please.yml`, конфигурация — `release-please-config.json` и `.release-please-manifest.json`). Версия определяется по [Conventional Commits](https://www.conventionalcommits.org/):

- `fix:` — patch-версия;
- `feat:` — minor-версия;
- `feat!:` / `fix!:` или `BREAKING CHANGE:` — major-версия.

После push в `main` release-please обновляет Release PR с изменениями в `CHANGELOG.md`, версией в корневом `package.json` и `package-lock.json`. Мерж Release PR создаёт тег `vX.Y.Z` и GitHub Release. Коммиты `docs:`, `chore:`, `refactor:`, `test:`, `ci:` в CHANGELOG не попадают и сами по себе релиз не запускают.

Для запуска `check.yml` на Release PR и тегах добавьте секрет `RELEASE_PLEASE_TOKEN` (fine-grained PAT с правами `contents`, `issues`, `pull-requests` — write): если он задан, workflow использует его вместо `GITHUB_TOKEN`. В настройках репозитория (Settings → Actions → General) также должно быть включено «Allow GitHub Actions to create and approve pull requests».

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
