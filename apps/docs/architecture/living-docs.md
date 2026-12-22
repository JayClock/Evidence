---
title: 活架构治理与防漂移机制（Living C4）
description: 解析 LikeC4 单模型源、官方双语交互站与 PNG 静态导出（pnpm docs:build）以及离线 Nx 图双向漂移门禁（pnpm c4:check）。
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

代码发生大重构时，手绘架构图和长篇文字极易腐化为“过时文档”。Evidence 将架构视为代码，在仓库中落地了**四层防漂移体系**，把不同颗粒度的文档交给最合适、可验证的机制维护：

| 层次                       | 维护载体                                                       | 负责人 / 触发时机                          | 自动化防漂移门禁                                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1–L3 系统架构模型与图** | `docs/architecture/*.c4` + `docs/architecture/i18n.zh-CN.json` | 架构或包依赖变更时执行 `pnpm exec nx sync` | `pnpm c4:check` 检查项目、标签、依赖和翻译漂移。`pnpm docs:build` 生成并校验官方双语交互站和 PNG，写入忽略的 `apps/docs/.vitepress/dist/diagrams/c4/`                 |
| **模型案例与 CLI 文档**    | `examples.lock.json` 和 `apps/docs/`                           | 修改模型、投影或 CLI 后                    | `docs.yml` 检查并构建双语文档。[独立案例作业](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml)验证锁定快照，应用测试由案例仓库各自执行。 |
| **四维包边界约束**         | `eslint.config.mjs` + `package.json` `nx.tags`                 | 每次 PR 静态检查                           | `ci.yml` 运行 `pnpm boundaries:drill` 与 `nx lint`                                                                                                                    |
| **L4 源码级实现索引**      | `openwiki/`（含 `.claims/` 证据链）                            | 合并大重构后触发 `openwiki-update.yml`     | `openwiki code --update` 基于 `git diff` 增量刷新底层源码摘要，不手写进用户文档                                                                                       |

---

## 1. LikeC4 单模型源（`docs/architecture/`）

所有 C4 视图共用同一份可校验模型源，避免多张图互相矛盾：

- [`likec4.config.json`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/likec4.config.json)：项目标识与全局配置。
- [`specification.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/specification.c4)：定义元素类型（`person`、`system`、`externalSystem`、`container`、`storage`、`subsystem`、`component`）、关系语义（`inproc`、`ipc`、`mcp`、`http`、`fs`、`llm`、`otlp`、`subprocess`、`testdep`）与主题 token。
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`：描述 L1/L2 运行时边界与各产品 Nx 项目的真实依赖关系，并在元素 `metadata` 中声明 `nxProject`、`layer`、`platform`、`scope` 与 `surface`。
- [`views.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/views.c4)：从同一模型派生 L1（`index`）、L2（`containers`）、三张 L3 组件视图（`core-pipeline`、`agent-mcp`、`desktop-workbench`）以及两张动态序列图（`flow-schema-to-acceptance`、`flow-desktop-mcp-write`）。

本地交互式浏览与编辑预览：

```sh
npx likec4 start docs/architecture
```

---

## 2. 一键校验、官方交互构建与 PNG 导出（`pnpm docs:build`）

Nx 同步生成器维护 LikeC4 模型快照，文档构建调用固定版本的官方 LikeC4 CLI。交互站和静态图只进入忽略的文档构建目录，**不成为产品运行时依赖**：

1. 通过固定版本的 LikeC4 API 严格校验语法、FQN 引用和所有本地化输入；
2. 使用官方 LikeC4 CLI 的内置布局与 PNG 导出，覆盖元素视图和时序视图；
3. `pnpm docs:build` 使用官方 CLI 在 `diagrams/c4/en/` 与 `diagrams/c4/zh/` 下构建带哈希历史的交互站。
4. 同一个官方 CLI 将全部视图导出为可解码的暗色主题 PNG，写入 `diagrams/c4/static/en/` 与 `diagrams/c4/static/zh/`。Playwright 和 CJK 字体只属于文档构建工具。

---

## 3. 离线 CI 漂移门禁（`pnpm c4:check`）

[`tools/architecture/check-c4-drift.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/tools/architecture/check-c4-drift.mjs) 在 CI（`ci.yml` 与 `docs.yml`）中**纯离线运行**，每次检查五类漂移：

1. **`.c4` / `i18n` 源与快照一致性**：若修改了 `.c4` 或 `i18n.zh-CN.json` 文件但忘记执行 `pnpm exec nx sync`，立即失败报错。
2. **双语模型与消费引用完整性**：确保每个 LikeC4 视图、元素、关系、技术栈文案和文档语言入口都有对应翻译。官方交互站与 PNG 由 `pnpm docs:build` 实际生成并校验。
3. **Nx 项目全覆盖**：对比实时 `nx graph` 与 `metadata.nxProject`，只要新增或删除 `apps/*` / `libs/*` 而未更新 C4 模型，CI 立即阻断。
4. **四维标签一致**：校验合并后的 Nx 项目图中的 `layer:*`、`platform:*`、`scope:*`、`surface:browser-safe` 与 C4 元数据严格对齐。
5. **跨包依赖边双向对齐**：把 `nx graph` 的真实包依赖边与 LikeC4 模型边做双向集合比对（自动聚合拆分了主进程/渲染进程的 `apps/desktop` 边），任何新增越界依赖或已删除的陈旧连线都会在 PR 阶段暴露。

---

## 4. 大规模代码重构时的文档协同节奏

1. **重构进行中**：先专注修改代码、Schema 与测试，不在中间态反复重写长篇文字。
2. **合并前收口**：
   - 运行 `pnpm exec nx sync` 更新 C4 模型并核对哪些模块边界或数据流发生了变化；
   - 运行 `pnpm c4:check` 和 `pnpm boundaries:drill`；
   - 按变动的模块更新 `apps/docs/architecture/` 与 `apps/docs/en/architecture/` 并跑通 `pnpm docs:build`；
   - 合入主干后按需触发 GitHub Actions 的 `OpenWiki Update`（`.github/workflows/openwiki-update.yml`）同步 L4 底层代码索引。
