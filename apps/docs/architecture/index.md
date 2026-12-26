---
title: 系统架构总览（C4 Model）
description: Evidence 的 LikeC4 架构即代码全景：L1 系统上下文、L2 容器边界、四维 Nx 依赖约束与 L3 组件流水线。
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
---

# 系统架构总览（C4 Model）

<script setup>
import { withBase } from 'vitepress'
</script>

要判断一条规则应该改在哪里，先看下表。要追踪调用关系，查看下方的 LikeC4 组件图和时序图。文末的四篇指南按模型从读取到验收的顺序介绍实现。

## 业务职责

<style scoped>
#业务职责 + table :is(th, td):first-child {
  white-space: nowrap;
}
</style>

| 职能     | 决策与交接                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 建模     | `schema` 定义文档和引用约束，`model-core` 解析关系和规则绑定，`cel` 按声明类型求值。范式目录声明哪些步骤被明确否定时应排除整套范式，以及哪些线索只触发追问。 |
| 故事     | `model-core` 展开故事和旅程，保留步骤来源。查阅步骤按 `sequence` 解析，`api` 再检查来源、角色和 GET 路由。                                                   |
| 编辑     | `model-session` 在同一事务中执行算子、维护派生查阅故事并记录撤销历史。路由输入改变也会触发重新投影。                                                         |
| 模拟     | `fulfillment` 为普通推演和 What-If 绑定相同的前置实例、路由和路径捕获。What-If 在独立的运行状态中改变假设。                                                  |
| 交付     | `api` 生成契约。`delivery-pipeline` 选择产物、检查文件归属，并在版本仍有效时发布。                                                                           |
| 验证     | `sensors` 汇总诊断，`acceptance-compiler` 编译计划，`acceptance` 执行 HTTP 验收。Runtime 按命令和阶段给出结论。                                              |
| 工作区   | Runtime 持有写入租约，协调保存和发布。`model-io` 统一源文件范围、字节摘要及受管文件读写。                                                                    |
| 智能协作 | Agent 管理对话，MCP 暴露工具。Runtime 按当前轮次决定是否审批，并核对写入回执。内存评估与生产会话共用派生查阅逻辑。                                           |

桌面工作台、CLI 和协议层把这些决定呈现给用户或调用方。比如同一条故事步骤从工作台打开联调时，导航按故事和步骤引用定位，交付功能再核对用例来自哪一次调用。

---

## 1. Level 1 · 系统上下文（System Context）

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/index.png')" alt="Evidence L1 系统上下文" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/index/')" target="_self">在 LikeC4 中查看系统上下文</a></div>
  <div class="ev-diagram-caption">L1 · 外部角色（建模师、后端/QA 工程师、CI 维护者）与外部系统（.evidence/ 工作区、模型端点、MCP 客户端、待测服务、OTLP/Langfuse、oasdiff/Schemathesis）</div>
</div>

---

## 2. Level 2 · 运行时容器与存储（Containers）

L2 展示五个运行单元和一处本地存储。`evidence-evals` 作为独立评测程序出现在这一层。L3 再展开各运行单元使用的共享 TypeScript 库。

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/containers.png')" alt="Evidence L2 运行时容器与存储" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/containers/')" target="_self">在 LikeC4 中查看运行时容器</a></div>
  <div class="ev-diagram-caption">L2 · Desktop Renderer、Desktop Main Host、Evidence CLI、Bilingual Docs Site、Agent Evaluation Harness 与本地缓存存储</div>
</div>

---

## 3. 四维架构约束与 Nx 包分层

各子包在 `nx.tags` 中声明边界，`eslint.config.mjs` 配置的 `@nx/enforce-module-boundaries` 规则在运行 `nx lint` 时检查跨包导入：

| 维度                       | 取值与边界语义                                                                                            | 典型包                                                                                                                       |
| :------------------------- | :-------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **`layer:*`**              | `schema` → `domain` → `io` → `projection` → `orchestration` → `contract`/`service`/`ui`/`feature` → `app` | `evidence-schema`、`evidence-model-core`、`evidence-api`、`evidence-acceptance`                                              |
| **`platform:*`**           | `universal`（零 `node:*` / DOM 依赖）｜ `node` ｜ `browser`（禁直连 Electron / MCP SDK / Pi SDK）         | `evidence-cel`、`evidence-model-io`、`desktop-feature-*`                                                                     |
| **`surface:browser-safe`** | 允许浏览器端仅导入纯计算包或安全子入口（如 `/browser`、`/delivery`）                                      | `evidence-agent`、`evidence-api`、`evidence-acceptance-compiler`                                                             |
| **`scope:*`**              | 隔离业务上下文边界；生产代码严禁依赖 `scope:evals`                                                        | `scope:shared`、`scope:model`、`scope:api`、`scope:acceptance`、`scope:sensors`、`scope:agent`、`scope:mcp`、`scope:desktop` |

`evidence-sensors` 是独立的 Node 跨阶段传感器与门禁引擎（`scope:sensors`），不依赖 Agent、MCP 或桌面端，也不提供浏览器入口。诊断契约 `SensorReport` 与通用索引 `DiagnosticIndex` 由 `evidence-model-core` 提供，渲染器经 IPC 获取报告。

---

## 4. Level 3 · 三张核心组件视图

### 4.1 建模、投影与黑盒验收主链路

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/core-pipeline.png')" alt="L3 核心流水线组件" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/core-pipeline/')" target="_self">在 LikeC4 中查看核心流水线</a></div>
  <div class="ev-diagram-caption">L3A · 从 Schema 与建模，到 OpenAPI 投影、验收编译与工作区交付</div>
</div>

CLI 将单次导出和持续同步交给 Runtime。Runtime 等待在途发布完成后释放工作区租约。只读比较由 CLI 直接调用 Acceptance，再选择输出格式和退出码。模型内核提供焦点事实，MCP 据此决定下一问。

### 4.2 Agent、MCP 桥、原生传感器与离线评测

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/agent-mcp.png')" alt="L3 Agent、MCP、传感器与离线评测" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/agent-mcp/')" target="_self">在 LikeC4 中查看 Agent 与 MCP</a></div>
  <div class="ev-diagram-caption">L3B · desktop-native 将 MCP 请求交给对应窗口的 CLI 会话，evidence-runtime 负责模型写入、传感器检查与产物发布</div>
</div>

### 4.3 桌面端工作台与 Typed IPC 边界

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/desktop-workbench.png')" alt="L3 桌面工作台与 Typed IPC 边界" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/desktop-workbench/')" target="_self">在 LikeC4 中查看桌面工作台</a></div>
  <div class="ev-diagram-caption">L3C · Electron Host / Renderer 通过 desktop-contracts 隔离文件系统与视图层，驱动 5 个独立 Feature 模块</div>
</div>

编辑器用回调和插槽组装五个功能模块。Story 负责导航和比较，Delivery 管理联调会话并索引诊断，Canvas 把只读会话快照投影到节点和边。Agent 适配对话线程，Ledger 生成实体行并导出 CSV。

对象搜索和诊断定位从完整模型读取对象身份。画布按当前范围和折叠状态计算坐标。布局失败时仍可查找对象，镜头移动则需要可见目标的坐标。

---

## 5. 运行时时序

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/flow-schema-to-acceptance.png')" alt="从加载和校验工作区模型，到发布 OpenAPI 并执行 HTTP 验收的时序" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/flow-schema-to-acceptance/')" target="_self">在 LikeC4 中查看从 Schema 到验收的时序</a></div>
</div>

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/flow-desktop-mcp-write.png')" alt="桌面 MCP 写入转交所属 CLI 会话，保存模型并发布产物的时序" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/flow-desktop-mcp-write/')" target="_self">在 LikeC4 中查看桌面 MCP 写入时序</a></div>
</div>

## 6. 按核心流水线分模块阅读

| 流水线阶段     | 对应文档                                                           | 核心包                                                                                                                 | 输入 → 输出                                                                                          |
| :------------- | :----------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **模块一**     | [Schema 契约与工作区 IO](/architecture/schema-and-io)              | `evidence-schema`、`evidence-model-io`                                                                                 | `.evidence/model/*.json` → `DomainModelDocument` + `modelDigest`                                     |
| **模块二**     | [模型构建、CEL 派生与静态门禁](/architecture/model-and-derivation) | `evidence-model-core`、`evidence-fulfillment`、`evidence-model-session`、`evidence-cel`、`evidence-canvas-interaction` | 算子 / CEL 规则 → `DomainGraph`、`ModelSession`、`FmCheckReport`、`SensorReport` / `DiagnosticIndex` |
| **模块三**     | [OpenAPI 3.1 与超媒体投影](/architecture/api-projection)           | `evidence-api`                                                                                                         | 已校验模型和故事 → `EvidenceApiSnapshot`、OpenAPI 3.1、`topology.json`                               |
| **模块四**     | [用例编译、契约比对与黑盒验收](/architecture/acceptance-and-gates) | `evidence-acceptance-compiler`、`evidence-acceptance`、`evidence-delivery-pipeline`                                    | 领域故事 + 投影路由 → 验收清单、负向派生用例、`oasdiff` & HTTP/Fuzz 报告                             |
| **架构图维护** | [Living C4：维护架构图](/architecture/living-docs)                 | `docs/architecture/*.c4`、`apps/docs/scripts/`                                                                         | LikeC4 模型与翻译 → 双语交互站与 PNG                                                                 |
| **Agent 驾驭** | [Agent 驾驭架构与自进化闭环](/architecture/agent-harness)          | `evidence-agent`、`evidence-sensors`、`evidence-mcp`、`evidence-evals`                                                 | 隔离提示词 + 禁用内置文件工具 + 原生传感器 + Promptfoo 三轮回归 / 消融                               |
