# ReClarity：面向 REA 的反 BLA 工具包

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity 是一个**反 BLA** 工具包。[BLA](https://github.com/qybaihe/bla)（Blind LLM Agents）用诱饵代码、固定上限的洪泛和看似干净的影子逻辑加固构建，使 AI 逆向工程代理 [REA](https://github.com/morluto/rea) 失败。BLA 必须保持程序行为不变，因此 ReClarity 在副本上清除 BLA 诱饵，并在 REA 读取之前通过运行来检查该副本。

**代理：**按照 [setup.md](setup.md) 从干净的机器开始完成准确的设置步骤。

## 安装

需要 [Bun](https://bun.sh)，并且 `PATH` 中有 [REA](https://github.com/morluto/rea)（`npm install --global rea-agents`）。在项目根目录运行：

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

第二条命令会把 `rea` shim 放在 `PATH` 中真正的 REA 之前，并包装 REA 的 MCP 启动器。它不需要代理，也不需要钩子。如果它提示 shim 不在 `PATH` 最前，请把它打印的那一行加入 shell 配置文件。其他代理、钩子、`--check` 和 `--remove`：[docs/install.md](docs/install.md)。

## 运行

```bash
rea analyze-javascript-application app.asar
```

把 `app.asar` 换成你的构建。shim 为这条命令运行一次真正的 REA；其他所有 `rea` 命令都是普通 REA。当 REA 触及上限时，stderr 上的一行 `[reclarity]` 会给出结论。没有 shim 时，运行 [docs/usage.md](docs/usage.md#run) 中的手动 `run.ts` 命令。

## 预期结果

- **干净构建：** REA 读取原件一次。没有干净副本（`clear`）。
- **大型真实构建：** REA 拒绝，例如 ASAR 头超过其上限。没有干净副本，`[reclarity]` 行会指出提高上限的 REA 设置（`limited-real`）。
- **BLA 构建：** ReClarity 清理一个副本，并在沙箱中运行原件和副本。当副本丢失了字节或条目且行为与原件相同时，REA 读取该副本（`hardened`）。

第四种结论 `sealed` 和完整表格见 [docs/usage.md](docs/usage.md#verdicts-of-runts)。

## ReClarity 与 LASIK

![BLA 3.6.1 上的 ReClarity 与 LASIK：5 个 JS 种子中，LASIK 得到 0 个正确副本，ReClarity 得到 5 个；3 个发布文件中，LASIK 得到 2 个，ReClarity 得到 3 个](docs/lasik-vs-reclarity.svg)

表格、方法和限制：[docs/measured-comparison.md](docs/measured-comparison.md)。

## 复现

`bun docs/benchmark/bench-lasik.ts --bla 3.6.1=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/bench --out /tmp/bench.json`: 工具设置和运行时间见 [docs/measured-comparison.md](docs/measured-comparison.md#reproduce)。

## 并排对比：带 BLA 的 REA，与带 BLA + ReClarity 的 REA

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## REA 运行时启动：`rea` shim 判断结果

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

视频展示的是早期的钩子方式；当前方式是 `rea` shim（[docs/install.md](docs/install.md#start-when-rea-runs-no-hook)）。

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

## 可选钩子

`setup-clarity` 钩子会拦住服从目标中文本的代理。它们不会启动 ReClarity：[docs/install.md](docs/install.md#optional-hooks-setup-clarity)。

## BLA 反混淆：它做什么

- **扫描**构建中的 BLA 陷阱形态，并给出 0 到 100 的分数。分数不决定 REA 读取什么。
- **清理构建的副本**；原件永不改变。
- **通过运行来检查**：在带覆盖率的 bwrap 沙箱中运行构建。从未运行的代码什么也证明不了。
- **用两个事实判断每个 REA 结果。**钥匙 1：REA 触及上限。钥匙 2：干净副本丢失了字节或条目，但行为与原件相同。
- **控制预算**，设有令牌和时间上限。REA 在原件上运行一次，仅在 `hardened` 结论时才在干净副本上再运行一次。
- **把目标文本当作数据**：诱饵文本本身就是一项发现。

## 文档

- [用法](docs/usage.md)：要求、所有命令、结论、skills，以及 REA 运行何时调用该 skill。
- [技术](docs/techniques.md)：每种 BLA 陷阱及其对策。
- [证明](docs/proof.md)：在 BLA 3.1.0 加固样本上的 A/B/C 运行，以及 BLA 3.2.2 技术覆盖表。
- [实测对比](docs/measured-comparison.md)：普通 REA、LASIK 和 ReClarity。
- [风险](docs/risks.md)：ReClarity 拒绝什么及原因。
- [架构](docs/architecture.md)：流程和工具。
- [Auto-trigger](docs/auto-trigger.md)：对给出 `run.ts` 命令的钩子所做的实时检查（2026-11-25）。
- [安装与运行](docs/install.md)、[端到端录制](docs/e2e-recording.md)。

## 贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.md)。漏洞报告方式见 [SECURITY.md](SECURITY.md)。变更列于 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE)
