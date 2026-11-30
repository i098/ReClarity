# ReClarity: kit anti-BLA para REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity es un kit de herramientas **anti-BLA**. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) endurece una compilación con código señuelo, inundaciones de límite fijo y lógica sombra de aspecto limpio para que el agente de ingeniería inversa con IA [REA](https://github.com/morluto/rea) falle. BLA debe mantener el comportamiento del programa, así que ReClarity limpia los señuelos de BLA en una copia y comprueba la copia ejecutándola antes de que REA la lea.

**Agentes:** sigue [setup.md](setup.md) para los pasos exactos de configuración desde una máquina limpia.

## Instalación

Necesita [Bun](https://bun.sh) y [REA](https://github.com/morluto/rea) en el `PATH` (`npm install --global rea-agents`). Ejecuta desde la raíz de tu proyecto:

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

El segundo comando coloca un shim `rea` antes del REA real en el `PATH` y envuelve los lanzadores MCP de REA. No necesita agente ni hook. Si dice que el shim no es el primero en el `PATH`, añade la línea que imprime a tu perfil de shell. Otros agentes, hooks, `--check` y `--remove`: [docs/install.md](docs/install.md).

## Ejecución

```bash
rea analyze-javascript-application app.asar
```

Sustituye `app.asar` por tu compilación. El shim ejecuta una vez el REA real para este comando; cualquier otro comando `rea` es REA normal. Cuando REA llega a un límite, una línea `[reclarity]` en stderr indica el veredicto. Sin el shim, ejecuta el comando manual `run.ts` de [docs/usage.md](docs/usage.md#run).

## Qué esperar

- **Compilación limpia:** REA lee el original una vez. Sin copia limpia (`clear`).
- **Compilación real grande:** REA se niega, por ejemplo con una cabecera ASAR por encima de su límite. Sin copia limpia, y la línea `[reclarity]` nombra el ajuste de REA que sube el límite (`limited-real`).
- **Compilación BLA:** ReClarity limpia una copia y ejecuta el original y la copia en un sandbox. REA lee la copia cuando perdió bytes o entradas y se comporta como el original (`hardened`).

El cuarto veredicto, `sealed`, y la tabla completa están en [docs/usage.md](docs/usage.md#verdicts-of-runts).

## ReClarity y LASIK

![ReClarity y LASIK en BLA 3.6.1: de 5 semillas JS, LASIK da 0 copias correctas y ReClarity 5; de 3 archivos de release, LASIK da 2 y ReClarity 3](docs/lasik-vs-reclarity.svg)

Tablas, método y límites: [docs/measured-comparison.md](docs/measured-comparison.md).

## Reproducir

`bun docs/benchmark/bench-lasik.ts --bla 3.6.1=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/bench --out /tmp/bench.json`: preparación de herramientas y tiempo de ejecución en [docs/measured-comparison.md](docs/measured-comparison.md#reproduce).

## Lado a lado: REA con BLA, y REA con BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## Empezar cuando REA se ejecuta: el shim `rea` juzga el resultado

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

El vídeo muestra la antigua vía por hook; la vía actual es el shim `rea` ([docs/install.md](docs/install.md#start-when-rea-runs-no-hook)).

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

## Hooks opcionales

Los hooks de `setup-clarity` detienen a un agente que obedece texto de un objetivo. No inician ReClarity: [docs/install.md](docs/install.md#optional-hooks-setup-clarity).

## Desofuscación de BLA: qué hace

- **Escanear** una compilación en busca de formas de trampa de BLA e informar una puntuación de 0 a 100. La puntuación no decide qué lee REA.
- **Limpiar una copia** de la compilación; el original nunca cambia.
- **Comprobar ejecutando** la compilación en un sandbox bwrap con cobertura. El código que nunca se ejecuta no prueba nada.
- **Juzgar cada resultado de REA** con dos hechos. Llave 1: REA llegó a un límite. Llave 2: una copia limpia perdió bytes o entradas pero se comporta como el original.
- **Vigilar el presupuesto** con topes de tokens y de tiempo. REA se ejecuta una vez sobre el original, y de nuevo solo con un veredicto `hardened`, sobre la copia limpia.
- **Tratar el texto del objetivo como datos**: el texto señuelo es un hallazgo.

## Documentación

- [Uso](docs/usage.md): requisitos, todos los comandos, los veredictos, los skills, cuándo las ejecuciones de REA llaman al skill.
- [Técnicas](docs/techniques.md): cada trampa de BLA y su respuesta.
- [Pruebas](docs/proof.md): ejecuciones A/B/C sobre una muestra endurecida con BLA 3.1.0, y la tabla de cobertura de técnicas de BLA 3.2.2.
- [Comparación medida](docs/measured-comparison.md): REA normal, LASIK y ReClarity.
- [Riesgos](docs/risks.md): qué rechaza ReClarity y por qué.
- [Arquitectura](docs/architecture.md): flujo y herramientas.
- [Auto-trigger](docs/auto-trigger.md): la comprobación en vivo (2026-11-25) del hook que dio el comando `run.ts`.
- [Instalar y ejecutar](docs/install.md), [grabación de extremo a extremo](docs/e2e-recording.md).

## Contribuir

Consulta [CONTRIBUTING.md](CONTRIBUTING.md). Informa de una vulnerabilidad como en [SECURITY.md](SECURITY.md). Los cambios se listan en [CHANGELOG.md](CHANGELOG.md).

## Licencia

[MIT](LICENSE)
