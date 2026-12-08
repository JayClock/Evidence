---
title: 系统架构总览（C4 Model）
description: Evidence Framework 的 LikeC4 架构即代码全景：L1 系统上下文、L2 容器边界、四维 Nx 依赖约束与 L3 组件流水线。
docType: architecture
nxProjects:
  - evidence-schema
  - evidence-model-core
  - evidence-api
  - evidence-acceptance-compiler
  - evidence-acceptance
  - evidence-delivery-pipeline
  - docs
nxTargets:
  - evidence-schema:test
  - evidence-model-core:test
  - evidence-api:test
  - evidence-acceptance-compiler:test
  - evidence-acceptance:test
  - evidence-delivery-pipeline:test
  - docs:build
covers:
  - docs/architecture/*.c4
  - docs/architecture/c4-snapshot.json
---

# 系统架构总览（C4 Model）

<script setup>
import { withBase } from 'vitepress'
</script>

Evidence Framework 采用 **LikeC4 架构即代码（Architecture as Code）** 维护整套系统全景视图，并与 Nx 依赖图及四维 ESLint 边界规则保持自动化同步。本系列文档按 **“Schema 契约 → 模型构建与派生 → API 投影 → 用例编译与黑盒验收”** 拆分为四个核心模块，并在最后一节说明活架构防漂移机制。

---

## 1. Level 1 · 系统上下文（System Context）

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/index-zh.svg')" alt="Evidence Framework L1 系统上下文" />
  <div class="ev-diagram-caption">L1 · 外部角色（建模师、后端/QA 工程师、CI 维护者）与外部系统（.evidence/ 工作区、LLM/ACP、待测服务、OTLP/Langfuse、oasdiff/Schemathesis）</div>
</div>

---

## 2. Level 2 · 运行时容器与存储（Containers）

整个 Monorepo 虽然包含 32 个 Nx 项目，但真正独立运行或承载持久化的 **C4 Container 只有 6 个**；其余 28 个共享 TypeScript 库（以及独立的 `evidence-evals` 评测框架）遵循 C4 粒度原则，统一在 L3 组件视图中展开，不在容器层把共享库画成进程。

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/containers-zh.svg')" alt="Evidence Framework L2 运行时容器与存储" />
  <div class="ev-diagram-caption">L2 · Desktop Renderer、Desktop Main Host、Evidence CLI、Bilingual Docs Site、Agent Evaluation Harness 与本地缓存存储</div>
</div>

---

## 3. 四维架构约束与 32 个 Nx 包分层

`eslint.config.mjs` 与各子包清单通过四组 `nx.tags` 强制单向依赖，并由 `pnpm boundaries:drill` 进行负向验证（确认越界导入必然导致 `nx lint` 失败）：

| 维度                       | 取值与边界语义                                                                                            | 典型包                                                                                                                                          |
| :------------------------- | :-------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| **`layer:*`**              | `schema` → `domain` → `io` → `projection` → `orchestration` → `contract`/`service`/`ui`/`feature` → `app` | `evidence-schema`、`evidence-model-core`、`evidence-api`、`evidence-acceptance`                                                                 |
| **`platform:*`**           | `universal`（零 `node:*` / DOM 依赖）｜ `node` ｜ `browser`（禁直连 Electron / MCP SDK / Pi SDK）         | `evidence-cel`、`evidence-model-io`、`desktop-feature-*`                                                                                        |
| **`surface:browser-safe`** | 允许浏览器端仅导入纯计算包或安全子入口（如 `/browser`、`/delivery`）                                      | `evidence-agent`、`evidence-api`、`evidence-acceptance-compiler`                                                                                |
| **`scope:*`**              | 隔离业务上下文边界；生产代码严禁依赖 `scope:evals`                                                        | `scope:shared`、`scope:model`、`scope:ingestion`、`scope:api`、`scope:acceptance`、`scope:sensors`、`scope:agent`、`scope:mcp`、`scope:desktop` |

资料导入（`scope:ingestion`）可以使用共享契约与模型能力，但 `scope:model` 不能反向依赖导入模块。MCP 仍可调用导入适配器。

`evidence-sensors` 是独立的 Node 跨阶段传感器与门禁引擎（`scope:sensors`），不依赖 Agent、MCP 或桌面端，也不提供浏览器入口。诊断契约 `SensorReport` 与通用索引 `DiagnosticIndex` 由 `evidence-model-core` 提供，渲染器经 IPC 获取报告。

---

## 4. Level 3 · 三张核心组件视图

### 4.1 建模、投影与黑盒验收主链路

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/core-pipeline-zh.svg')" alt="L3 核心流水线组件" />
  <div class="ev-diagram-caption">L3A · 从 Schema 与建模，到 OpenAPI 投影、验收编译与工作区交付</div>
</div>

### 4.2 Agent、MCP 桥、原生传感器与离线评测

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/agent-mcp-zh.svg')" alt="L3 Agent、MCP、传感器与离线评测" />
  <div class="ev-diagram-caption">L3B · 内置 Pi 与外部 ACP/MCP 客户端经 evidence-mcp 内部工具注册表与 desktop-services 读写模型并触发传感器</div>
</div>

### 4.3 桌面端工作台与 Typed IPC 边界

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/desktop-workbench-zh.svg')" alt="L3 桌面工作台与 Typed IPC 边界" />
  <div class="ev-diagram-caption">L3C · Electron Host / Renderer 通过 desktop-contracts 隔离文件系统与视图层，驱动 8 个独立 Feature 模块</div>
</div>

---

## 5. 按核心流水线分模块阅读

| 流水线阶段     | 对应文档                                                           | 核心包                                                                                                                                       | 输入 → 输出                                                                                                |
| :------------- | :----------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| **模块一**     | [Schema 契约与工作区 IO](/architecture/schema-and-io)              | `evidence-schema`、`evidence-model-io`                                                                                                       | `.evidence/model/*.json` → `DomainModelDocument` + `modelDigest`                                           |
| **模块二**     | [模型构建、CEL 派生与静态门禁](/architecture/model-and-derivation) | `evidence-model-core`、`evidence-fulfillment`、`evidence-model-session`、`evidence-cel`、`evidence-ingestion`、`evidence-canvas-interaction` | 草稿/算子/CEL 规则 → `DomainGraph`、`ModelSession`、`FmCheckReport` v6、`SensorReport` / `DiagnosticIndex` |
| **模块三**     | [OpenAPI 3.1 与超媒体投影](/architecture/api-projection)           | `evidence-api`                                                                                                                               | 已校验模型 + 路由选区 → `EvidenceApiSnapshot`、OpenAPI 3.1、`topology.json`                                |
| **模块四**     | [用例编译、契约比对与黑盒验收](/architecture/acceptance-and-gates) | `evidence-acceptance-compiler`、`evidence-acceptance`、`evidence-delivery-pipeline`                                                          | 领域故事 + 投影路由 → 验收清单、负向派生用例、`oasdiff` & HTTP/Fuzz 报告                                   |
| **防漂移治理** | [活架构治理与防漂移机制](/architecture/living-docs)                | `docs/architecture/*.c4`、`tools/architecture/`                                                                                              | LikeC4 单模型源 + Nx 图双向漂移门禁（`pnpm c4:check`）                                                     |
| **Agent 驾驭** | [Agent 驾驭架构与自进化闭环](/architecture/agent-harness)          | `evidence-agent`、`evidence-sensors`、`evidence-mcp`、`evidence-evals`                                                                       | 隔离提示词 + 禁用内置文件工具 + 原生传感器 + Promptfoo `pass^3` / 消融回归                                 |
