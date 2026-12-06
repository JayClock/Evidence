---
title: 活架构治理与防漂移机制（Living C4）
description: 解析 LikeC4 单模型源、双语 SVG 确定性渲染（pnpm c4:sync）与离线 Nx 图双向漂移门禁（pnpm c4:check）。
docType: architecture
nxProjects:
  - docs
nxTargets:
  - docs:build
covers:
  - docs/architecture/*.c4
  - tools/architecture/check-c4-drift.mjs
  - tools/architecture/sync-architecture.mjs
---

# 活架构治理与防漂移机制（Living C4）

代码发生大重构时，手绘架构图和长篇文字极易腐化为“过时文档”。Evidence Framework 将架构视为代码，在仓库中落地了**四层防漂移体系**，把不同颗粒度的文档交给最合适、可验证的机制维护：

| 层次                       | 维护载体                                                                                    | 负责人 / 触发时机                      | 自动化防漂移门禁                                                                                                       |
| :------------------------- | :------------------------------------------------------------------------------------------ | :------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| **L1–L3 系统架构模型与图** | `docs/architecture/*.c4` + `i18n.zh-CN.json` + `apps/docs/public/diagrams/c4/*-{zh,en}.svg` | 架构或包依赖变更时执行 `pnpm c4:sync`  | `likec4 validate` 校验 DSL；**`pnpm c4:check` 在 CI 拦截项目增删、标签漂移、依赖边不一致或中英文图缺失**               |
| **端到端示例与命令行契约** | `examples/*` + `apps/docs/`                                                                 | 修改模型、投影或 CLI 后                | `docs.yml` 构建前强制运行 `pnpm examples:verify`、`pnpm example:commodity-rfp:accept` 与 `pnpm docs:build`（死链检查） |
| **四维包边界约束**         | `eslint.config.mjs` + `package.json` `nx.tags`                                              | 每次 PR 静态检查                       | `ci.yml` 运行 `pnpm boundaries:drill` 与 `nx lint`                                                                     |
| **L4 源码级实现索引**      | `openwiki/`（含 `.claims/` 证据链）                                                         | 合并大重构后触发 `openwiki-update.yml` | `openwiki code --update` 基于 `git diff` 增量刷新底层源码摘要，不手写进用户文档                                        |

---

## 1. LikeC4 单模型源（`docs/architecture/`）

所有 C4 视图共用同一份可校验模型源，避免多张图互相矛盾：

- [`likec4.config.json`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/likec4.config.json)：项目标识与全局配置。
- [`specification.c4`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/specification.c4)：定义元素类型（`person`、`system`、`externalSystem`、`container`、`storage`、`subsystem`、`component`）、关系语义（`inproc`、`ipc`、`mcp`、`http`、`fs`、`llm`、`otlp`、`subprocess`、`testdep`）与主题 token。
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`：描述 L1/L2 运行时边界与全部 29 个 Nx 包的真实依赖关系，并在元素 `metadata` 中声明 `nxProject`、`layer`、`platform`、`scope` 与 `surface`。
- [`views.c4`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/views.c4)：从同一模型派生 L1（`index`）、L2（`containers`）、三张 L3 组件视图（`core-pipeline`、`agent-mcp`、`desktop-workbench`）以及两张动态序列图（`flow-schema-to-acceptance`、`flow-desktop-mcp-write`）。

本地交互式浏览与编辑预览：

```sh
npx likec4 start docs/architecture
```

---

## 2. 一键校验、布局导出与 SVG 渲染（`pnpm c4:sync`）

执行 `pnpm c4:sync`（脚本位于 [`tools/architecture/sync-architecture.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/architecture/sync-architecture.mjs)）会按顺序完成四件事，且**不依赖 Playwright 或本地安装 `dot` 二进制**：

1. 调用 `likec4 validate --no-layout --max-warnings 0 --json` 严格校验语法与 FQN 引用；
2. 调用 `likec4 export json` 触发 LikeC4 内置 Graphviz WASM 引擎计算各视图布局坐标与序列图泳道；
3. 调用 [`render-c4-svg.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/architecture/render-c4-svg.mjs) 结合 [`i18n.zh-CN.json`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/i18n.zh-CN.json) 将全部视图确定性地渲染为暗色主题的中英文双语 SVG（`*-zh.svg` 与 `*-en.svg`），输出到 `apps/docs/public/diagrams/c4/`；
4. 生成精简的 `docs/architecture/c4-snapshot.json`（含 `.c4` 源文件摘要、`.svg` 摘要、元素元数据及模型边），并立即执行一次 `check-c4-drift.mjs`。

---

## 3. 离线 CI 漂移门禁（`pnpm c4:check`）

[`tools/architecture/check-c4-drift.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/architecture/check-c4-drift.mjs) 在 CI（`ci.yml` 与 `docs.yml`）中**纯离线运行**，每次检查五类漂移：

1. **`.c4` / `i18n` 源与快照一致性**：若修改了 `.c4` 或 `i18n.zh-CN.json` 文件但忘记执行 `pnpm c4:sync`，立即失败报错。
2. **双语 SVG 与翻译完整性**：确保 `apps/docs/public/diagrams/c4/` 中每个视图均存在且仅存在最新的 `*-zh.svg` 与 `*-en.svg`，且所有视图、元素与连线文案均已翻译。
3. **Nx 项目全覆盖**：对比实时 `nx graph` 与 `metadata.nxProject`，只要新增或删除 `apps/*` / `libs/*` 而未更新 C4 模型，CI 立即阻断。
4. **四维标签一致**：校验各包 `package.json` / `project.json` 中的 `layer:*`、`platform:*`、`scope:*`、`surface:browser-safe` 与 C4 元数据严格对齐。
5. **跨包依赖边双向对齐**：把 `nx graph` 的真实包依赖边与 LikeC4 模型边做双向集合比对（自动聚合拆分了主进程/渲染进程的 `apps/desktop` 边），任何新增越界依赖或已删除的陈旧连线都会在 PR 阶段暴露。

---

## 4. 大规模代码重构时的文档协同节奏

1. **重构进行中**：先专注修改代码、Schema 与测试，不在中间态反复重写长篇文字。
2. **合并前收口**：
   - 运行 `pnpm c4:sync` 更新 C4 模型并核对哪些模块边界或数据流发生了变化；
   - 运行 `pnpm c4:check`、`pnpm boundaries:drill` 与 `pnpm examples:verify`；
   - 按变动的模块更新 `apps/docs/architecture/` 与 `apps/docs/en/architecture/` 并跑通 `pnpm docs:build`；
   - 合入主干后按需触发 GitHub Actions 的 `OpenWiki Update`（`.github/workflows/openwiki-update.yml`）同步 L4 底层代码索引。
