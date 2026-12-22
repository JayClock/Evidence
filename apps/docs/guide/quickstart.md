---
title: 五分钟快速体验
description: 用桌面内置模板体验建模，或通过 CLI 检查、回放并导出已有工作区。
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - apps/cli/src/commands/story.ts
---

# 五分钟快速体验

## 在桌面端打开模型

1. 安装并启动桌面端。[安装与环境准备](./installation)
2. 在首页从「商品采购」模板新建项目并保存到本地。已有项目时，点击「打开本地项目」（`Cmd/Ctrl+O`），选择包含 `.evidence/` 的目录。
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

应用依赖、固定 CLI 版本以及服务和浏览器验收入口见案例仓库。[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp#readme)

更多模型、按名获取的锁定快照与独立验证结果见[分级案例与工作流](./examples)。
