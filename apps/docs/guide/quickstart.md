---
title: 五分钟快速体验
description: 用桌面内置模板体验建模，或通过 CLI 检查、回放并导出已有工作区。
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - apps/cli/src/commands/story.ts
---

# 五分钟快速体验

## 在桌面端打开模型

1. 安装并启动桌面端。[安装与环境准备](./installation)
2. 在首页「商品询价采购」卡片中点「使用模板」，选择保存位置并创建项目。已有项目时，点击「打开本地项目」（`Cmd/Ctrl+O`），选择包含 `.evidence/` 的目录。
3. 按 `Cmd/Ctrl+3` 打开「业务流」，选中故事并播放。核对谁申请付款、谁确认付款、哪一步读取付款回执。
4. 打开交付中心，查看模型检查结果与投影后的 OpenAPI 操作。[建立自己的模型](./first-model)

## 检查并导出已有工作区

打开终端，进入包含 `.evidence/model/` 的工作区根目录，例如刚保存的项目，再运行已安装的 CLI。

```sh
evidence --version
evidence check
evidence story
evidence export
evidence export --verify
```

- `check` 检查模型结构与规则。
- `story` 生成离线故事，添加 `--flow <id>` 可选中某条流程。
- `export` 写入发布契约和验收计划。`export --verify` 逐字节核对已发布文件。

从 `.evidence/INDEX.md` 查看产物索引。接口契约在 `.evidence/delivery/release/openapi.json`，HTTP 验收计划在 `.evidence/acceptance/evidence-acceptance.json`。

## 运行完整采购应用

按[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme) 准备应用依赖。在案例仓库根目录执行以下命令。安装脚本按 `.evidence-cli-version` 获取固定版本，无需检出 Evidence 源码或全局安装 CLI。

```sh
git fetch origin 48bd63d77ef59af2b37171bc6e261b297c7f0557
git switch --detach 48bd63d77ef59af2b37171bc6e261b297c7f0557
scripts/install-evidence
scripts/evidence --version
scripts/evidence export --verify
npm --prefix frontend ci
(cd frontend && npx playwright install chromium)
scripts/accept --with-ui
```

更多公开模型和各案例的运行说明见[分级案例与工作流](./examples)。
