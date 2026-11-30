# ReClarity: набор инструментов анти-BLA для REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity — это набор инструментов **анти-BLA**. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) усиливает сборку ложным кодом, потоками с фиксированным пределом и «теневой» логикой, выглядящей чисто, чтобы ИИ-агент обратной разработки [REA](https://github.com/morluto/rea) терпел неудачу. BLA обязан сохранять поведение программы, поэтому ReClarity очищает ложные приманки BLA в копии и проверяет копию запуском, прежде чем её прочитает REA.

**Агентам:** следуйте [setup.md](setup.md) для точных шагов настройки с чистой машины.

## Установка

Нужны [Bun](https://bun.sh) и [REA](https://github.com/morluto/rea) в `PATH` (`npm install --global rea-agents`). Запускайте из корня проекта:

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

Вторая команда ставит shim `rea` перед настоящим REA в `PATH` и оборачивает MCP-лаунчеры REA. Агент и хук не нужны. Если команда сообщает, что shim не первый в `PATH`, добавьте выведенную строку в профиль оболочки. Другие агенты, хуки, `--check` и `--remove`: [docs/install.md](docs/install.md).

## Запуск

```bash
rea analyze-javascript-application app.asar
```

Замените `app.asar` своей сборкой. Shim один раз запускает настоящий REA для этой команды; любая другая команда `rea` — обычный REA. Когда REA упирается в предел, одна строка `[reclarity]` в stderr называет вердикт. Без shim выполните ручную команду `run.ts` из [docs/usage.md](docs/usage.md#run).

## Чего ожидать

- **Чистая сборка:** REA один раз читает оригинал. Чистой копии нет (`clear`).
- **Большая настоящая сборка:** REA отказывается, например из-за заголовка ASAR выше его предела. Чистой копии нет, а строка `[reclarity]` называет параметр REA, поднимающий предел (`limited-real`).
- **Сборка BLA:** ReClarity очищает копию и запускает оригинал и копию в песочнице. REA читает копию, если она потеряла байты или записи и ведёт себя как оригинал (`hardened`).

Четвёртый вердикт, `sealed`, и полная таблица — в [docs/usage.md](docs/usage.md#verdicts-of-runts).

## ReClarity и LASIK

![ReClarity и LASIK на BLA 3.6.1: из 5 JS-образцов LASIK даёт 0 верных копий, ReClarity — 5; из 3 релизных файлов LASIK даёт 2, ReClarity — 3](docs/lasik-vs-reclarity.svg)

Таблицы, метод и ограничения: [docs/measured-comparison.md](docs/measured-comparison.md).

## Воспроизведение

`bun docs/benchmark/bench-lasik.ts --bla 3.6.1=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/bench --out /tmp/bench.json`: настройка инструментов и время запуска — в [docs/measured-comparison.md](docs/measured-comparison.md#reproduce).

## Бок о бок: REA с BLA и REA с BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## Старт при запуске REA: shim `rea` оценивает результат

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

Видео показывает прежний путь через хук; текущий путь — shim `rea` ([docs/install.md](docs/install.md#start-when-rea-runs-no-hook)).

```mermaid
flowchart TD
    A["Agent runs rea"] --> B["The shim runs the real REA once, on the original"]
    B --> C{"Key 1: does the REA record show a limit?"}
    C -->|no| D["clear: REA reads the original"]
    C -->|yes| E["Key 2: clean a copy, then run the original and the copy in a sandbox"]
    E -->|"key 2 cannot be proven here"| G["limited-real: REA reads the original"]
    E --> F{"Did the copy lose bytes or entries, and behave like the original?"}
    F -->|no| G
    F -->|"no, on a sealed build"| H["sealed: the build checks its own bytes, so REA does not run again"]
    F -->|yes| I["hardened: REA reads the clean copy"]
    I --> J["The shim runs REA again, on the clean copy"]
```

## Дополнительные хуки

Хуки `setup-clarity` останавливают агента, который выполняет текст из цели. Они не запускают ReClarity: [docs/install.md](docs/install.md#optional-hooks-setup-clarity).

## Деобфускация BLA: что она делает

- **Сканирует** сборку на формы ловушек BLA и выдаёт оценку от 0 до 100. Оценка не определяет, что читает REA.
- **Очищает копию** сборки; оригинал никогда не меняется.
- **Проверяет запуском** сборки в песочнице bwrap с покрытием. Код, который не выполнялся, ничего не доказывает.
- **Оценивает каждый результат REA** по двум фактам. Ключ 1: REA упёрся в предел. Ключ 2: чистая копия потеряла байты или записи, но ведёт себя как оригинал.
- **Держит бюджет** лимитами токенов и времени. REA запускается один раз на оригинале и снова только при вердикте `hardened` — на чистой копии.
- **Считает текст цели данными**: текст-приманка — это находка.

## Документация

- [Использование](docs/usage.md): требования, все команды, вердикты, skills, когда запуски REA вызывают skill.
- [Техники](docs/techniques.md): каждая ловушка BLA и ответ на неё.
- [Доказательства](docs/proof.md): прогоны A/B/C на усиленном образце BLA 3.1.0 и таблица покрытия техник BLA 3.2.2.
- [Измеренное сравнение](docs/measured-comparison.md): обычный REA, LASIK и ReClarity.
- [Риски](docs/risks.md): от чего ReClarity отказывается и почему.
- [Архитектура](docs/architecture.md): поток и инструменты.
- [Auto-trigger](docs/auto-trigger.md): живая проверка (2026-11-25) хука, давшего команду `run.ts`.
- [Установка и запуск](docs/install.md), [сквозная запись](docs/e2e-recording.md).

## Участие

См. [CONTRIBUTING.md](CONTRIBUTING.md). О уязвимости сообщайте, как описано в [SECURITY.md](SECURITY.md). Изменения перечислены в [CHANGELOG.md](CHANGELOG.md).

## Лицензия

[MIT](LICENSE)
