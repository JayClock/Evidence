---
title: Living C4：维护架构图
description: 如何维护 LikeC4 模型和中文翻译，并构建中英文交互式架构图与静态 PNG。
docType: architecture
nxProjects:
  - docs
nxTargets:
  - docs:build
covers:
  - docs/architecture/*.c4
  - docs/architecture/i18n.zh-CN.json
  - apps/docs/scripts/build-architecture.mjs
---

# Living C4：维护架构图

Evidence 将 LikeC4 模型与代码一起维护。架构或包依赖变化时，对照 Nx 项目图更新模型、中文翻译和受影响的中英文文档。架构图从模型生成，不手工编辑生成文件。

---

## 1. LikeC4 单模型源（`docs/architecture/`）

所有 C4 视图共用同一份可校验模型源，避免多张图互相矛盾：

- [`likec4.config.json`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/likec4.config.json)：项目标识与全局配置。
- [`specification.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/specification.c4)：定义元素类型（`person`、`system`、`externalSystem`、`container`、`storage`、`subsystem`、`component`）、关系语义（`inproc`、`ipc`、`mcp`、`http`、`fs`、`llm`、`otlp`、`subprocess`、`testdep`）与主题 token。
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`：描述 L1/L2 运行时边界与各产品 Nx 项目的真实依赖关系，并在元素 `metadata` 中声明 `nxProject`、`layer`、`platform`、`scope` 与 `surface`。
- [`views.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/views.c4)：从同一模型派生 L1（`index`）、L2（`containers`）、三张 L3 组件视图（`core-pipeline`、`agent-mcp`、`desktop-workbench`）以及两张动态序列图（`flow-schema-to-acceptance`、`flow-desktop-mcp-write`）。

本地交互式浏览与编辑预览：

```sh
pnpm exec likec4 start docs/architecture
```

---

## 2. 构建交互式架构图与 PNG（`pnpm docs:build`）

`pnpm docs:build` 构建 VitePress 站点，并调用 [`apps/docs/scripts/build-architecture.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/apps/docs/scripts/build-architecture.mjs) 生成 LikeC4 架构图。交互站写入 `apps/docs/.vitepress/dist/diagrams/c4/` 下的 `en/` 和 `zh/`，暗色主题 PNG 写入同一目录下的 `static/en/` 和 `static/zh/`。Playwright 和 CJK 字体只用于文档构建，不是产品运行时依赖。

---

## 3. 架构变更时如何更新文档

1. 运行 `pnpm exec nx graph`，核对有变动的项目、依赖和包边界。按变动更新 `docs/architecture/` 下的模型、视图和 `i18n.zh-CN.json`。Nx 的 TypeScript 项目引用由 `pnpm exec nx sync` 单独更新。
2. 更新 `apps/docs/architecture/` 与 `apps/docs/en/architecture/` 中受影响的页面。运行 `pnpm docs:build`，确认两种语言的视图及链接都可用。
3. 大规模重构合并后，可按需触发 GitHub Actions 的 `OpenWiki Update`（`.github/workflows/openwiki-update.yml`），刷新 L4 源码索引。
