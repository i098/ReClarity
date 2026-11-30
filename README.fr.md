# ReClarity : boîte à outils anti-BLA pour REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity est une boîte à outils **anti-BLA**. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) durcit un build avec du code leurre, des inondations à limite fixe et une logique fantôme d'apparence propre, afin que l'agent d'ingénierie inverse par IA [REA](https://github.com/morluto/rea) échoue. BLA doit conserver le comportement du programme ; ReClarity nettoie donc les leurres BLA sur une copie et vérifie la copie en l'exécutant avant que REA ne la lise.

**Agents :** suivez [setup.md](setup.md) pour la configuration exacte depuis une machine vierge.

## Installation

Nécessite [Bun](https://bun.sh) et [REA](https://github.com/morluto/rea) dans le `PATH` (`npm install --global rea-agents`). Exécutez depuis la racine de votre projet :

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

La seconde commande place un shim `rea` avant le vrai REA dans le `PATH` et enveloppe les lanceurs MCP de REA. Elle ne demande ni agent ni hook. Si elle indique que le shim n'est pas le premier dans le `PATH`, ajoutez la ligne qu'elle affiche à votre profil shell. Autres agents, hooks, `--check` et `--remove` : [docs/install.md](docs/install.md).

## Exécution

```bash
rea analyze-javascript-application app.asar
```

Remplacez `app.asar` par votre build. Le shim exécute une fois le vrai REA pour cette commande ; toute autre commande `rea` est du REA simple. Quand REA atteint une limite, une ligne `[reclarity]` sur stderr donne le verdict. Sans le shim, lancez la commande manuelle `run.ts` de [docs/usage.md](docs/usage.md#run).

## À quoi s'attendre

- **Build propre :** REA lit l'original une fois. Pas de copie propre (`clear`).
- **Gros build réel :** REA refuse, par exemple sur un en-tête ASAR au-dessus de sa limite. Pas de copie propre, et la ligne `[reclarity]` nomme le réglage de REA qui relève la limite (`limited-real`).
- **Build BLA :** ReClarity nettoie une copie et exécute l'original et la copie dans un bac à sable. REA lit la copie si elle a perdu des octets ou des entrées et se comporte comme l'original (`hardened`).

Le quatrième verdict, `sealed`, et le tableau complet sont dans [docs/usage.md](docs/usage.md#verdicts-of-runts).

## ReClarity et LASIK

![ReClarity et LASIK sur BLA 3.6.1 : sur 5 graines JS, LASIK donne 0 copie correcte et ReClarity 5 ; sur 3 fichiers de release, LASIK en donne 2 et ReClarity 3](docs/lasik-vs-reclarity.svg)

Tableaux, méthode et limites : [docs/measured-comparison.md](docs/measured-comparison.md).

## Reproduire

`bun docs/benchmark/bench-lasik.ts --bla 3.6.1=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/bench --out /tmp/bench.json`: installation des outils et durée d'exécution dans [docs/measured-comparison.md](docs/measured-comparison.md#reproduce).

## Côte à côte : REA avec BLA, et REA avec BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## Démarrer quand REA s'exécute : le shim `rea` juge le résultat

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

La vidéo montre l'ancienne voie par hook ; la voie actuelle est le shim `rea` ([docs/install.md](docs/install.md#start-when-rea-runs-no-hook)).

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

## Hooks optionnels

Les hooks `setup-clarity` arrêtent un agent qui obéit au texte d'une cible. Ils ne démarrent pas ReClarity : [docs/install.md](docs/install.md#optional-hooks-setup-clarity).

## Désobfuscation BLA : ce que fait l'outil

- **Analyser** un build à la recherche des formes de pièges BLA et donner un score de 0 à 100. Le score ne décide pas de ce que REA lit.
- **Nettoyer une copie** du build ; l'original ne change jamais.
- **Vérifier par l'exécution** du build dans un bac à sable bwrap avec couverture. Le code jamais exécuté ne prouve rien.
- **Juger chaque résultat de REA** avec deux faits. Clé 1 : REA a atteint une limite. Clé 2 : une copie propre a perdu des octets ou des entrées mais se comporte comme l'original.
- **Garder le budget** avec des plafonds de jetons et de temps. REA s'exécute une fois sur l'original, et une seconde fois seulement sur un verdict `hardened`, sur la copie propre.
- **Traiter le texte de la cible comme des données** : un texte d'appât est un constat.

## Docs

- [Usage](docs/usage.md) : prérequis, toutes les commandes, les verdicts, les skills, quand les exécutions de REA appellent le skill.
- [Techniques](docs/techniques.md) : chaque piège BLA et sa réponse.
- [Preuve](docs/proof.md) : exécutions A/B/C sur un échantillon durci BLA 3.1.0, et le tableau de couverture des techniques BLA 3.2.2.
- [Comparaison mesurée](docs/measured-comparison.md) : REA simple, LASIK et ReClarity.
- [Risques](docs/risks.md) : ce que ReClarity refuse et pourquoi.
- [Architecture](docs/architecture.md) : flux et outils.
- [Auto-trigger](docs/auto-trigger.md) : la vérification en direct (2026-11-25) du hook qui a donné la commande `run.ts`.
- [Installation et exécution](docs/install.md), [enregistrement de bout en bout](docs/e2e-recording.md).

## Contribuer

Voir [CONTRIBUTING.md](CONTRIBUTING.md). Signalez une vulnérabilité comme dans [SECURITY.md](SECURITY.md). Les changements sont listés dans [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE)
