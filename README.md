<div align="center">

<img src="apps/docs/public/logo.svg" alt="Evidence Framework Logo" width="72" height="72" />

# Evidence Framework

**The Pencil for Backend Architecture** · AI 原生业务建模与黑盒验收工作台

[English](README.en.md) · [在线文档](https://jayclock.github.io/Evidence/) · [五分钟体验](https://jayclock.github.io/Evidence/guide/quickstart) · [分级案例](examples/README.md) · [下载安装包](https://github.com/JayClock/Evidence/releases)

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/JayClock/Evidence/actions/workflows/ci.yml/badge.svg)](https://github.com/JayClock/Evidence/actions/workflows/ci.yml)
[![Docs](https://github.com/JayClock/Evidence/actions/workflows/docs.yml/badge.svg)](https://jayclock.github.io/Evidence/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.22.2-339933?logo=node.js&logoColor=white)](ENVIRONMENT.md)
[![pnpm](https://img.shields.io/badge/pnpm-12.16.1-F69220?logo=pnpm&logoColor=white)](pnpm-workspace.yaml)

</div>

---

采购方订了 12 件商品，每件 1,250 分。谁有权限核定总价？谁来确认收货？如果只交付了 10 件，还能不能申请开票？

**Evidence Framework** 采用 **履约建模法（Fulfillment Modeling）** 与语言无关的形式化 DSL，把业务权责、凭证流转、时限窗口和服务端计算规则沉淀为单一真相源。AI 根据业务原文起草模型，人在确定性画布上逐轮审阅并保留或撤回；同一份模型随后投影出 **OpenAPI 3.1 契约** 与 **HTTP 黑盒验收套件**，为任意语言栈的服务端实现提供不可伪造的交付基线。

<div align="center">
  <img src="apps/docs/public/media/draft-review.jpg" alt="Evidence 桌面工作台：从原文起草凭证并逐轮审阅" width="90%" />
  <br />
  <sub>桌面端工作台：AI 通过受控算子起草模型，确定性自动布局与逐轮保留 / 撤回审阅（<a href="https://jayclock.github.io/Evidence/guide/first-model">查看实录视频</a>）</sub>
</div>

---

## 为什么选择 Evidence？

| 维度                | 传统手工开发                            | 自然语言 Spec + 放手式 AI 编码                     | Evidence 履约建模驱动                                                                 |
| ------------------- | --------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **需求与抽象**      | 实体耦合于特定 ORM / 框架，文档长期滞后 | 靠长篇自然语言 Spec 约定规则，易歧义且随上下文漂移 | **语言无关的履约原语**：上下文、角色、合同、请求、确认与凭证                          |
| **安全与派生边界**  | 校验规则散落各处，易漏掉入参覆盖防护    | 靠提示词提醒别信任前端，仍易把金额/状态暴露为入参  | **API 入参物理隔离 + 422 用例**：派生字段只读出参，越权覆盖自动拦截                   |
| **人机协作方式**    | 缺乏结构化共同语言                      | 手工维护巨型 Markdown Spec，人类逐行审查生成代码   | **确定性画布 + 空间指针**：按轮保留（`Cmd/Ctrl+Enter`）或撤回（`Cmd/Ctrl+Backspace`） |
| **Coding 验收依据** | 实现与自写单测耦合，难独立证明          | 让同一 AI 读 Spec 写实现再写单测，测试容易迁就实现 | **以 API 设计作外部黑盒考卷**：OpenAPI 3.1 + HTTP 验收 + `oasdiff` 与双门禁           |

## 端到端工作流

```mermaid
flowchart LR
  A[业务原文 / 需求] --> B[AI 起草履约模型]
  B --> C[桌面画布与故事审阅]
  C -->|保留本轮| D[静态检查 & 故事推演]
  C -->|撤回并澄清| B
  D --> E[导出 OpenAPI 3.1 & HTTP 验收套件]
  E --> F[任意语言实现后端]
  E --> G[HTTP 黑盒验收 & oasdiff 门禁]
  F --> G
```

> **自然语言只用于上游建模澄清，不作为下游 Coding 的模糊 Spec。** 编码助手拿到的不是上千字自然语言需求，而是确定的 OpenAPI 3.1 契约与可执行的 HTTP 黑盒考卷；内部用什么语言、ORM 或表结构由实现方自由决定，外部行为全绿才算交付完成。

## 核心能力

- **领域故事与履约建模法融合实践**：模糊场景先在对话起草带「原文事实 / 待确认补全」的领域故事并按条款三分类 / 服务蓝图表格渐进铺设，再收口为 `pre_contract`、`contract` 与 `domain` 边界、CR 不可变凭证、五阶段生命周期与违约补偿链；支持时刻凭证直连、共享参与元素、跨合同 `plays_role` 反转依赖与 `role.domain` / `third_party` 能力契约。[融合实践](https://jayclock.github.io/Evidence/concepts/domain-storytelling-and-fm) · [履约建模法](https://jayclock.github.io/Evidence/concepts/fulfillment-101)
- **AI 原生工作台与受控算子**：支持内置 Pi（云端模型或无 Key 本地 Ollama 等 OpenAI 兼容端点）、本地 ACP CLI（`claude-agent-acp`、`codex-acp`、`opencode acp`），以及 Cursor / Claude Desktop 通过 `--mcp-stdio` 连接当前选区。所有写入均为原子补丁，支持逐轮审阅与撤销。[配置 AI 与 MCP](https://jayclock.github.io/Evidence/how-to/ai-and-mcp)
- **故事回放与 What-If 异常推演**：离线重放带业务时钟和旁白（`narration`）的领域故事；在任意履约请求处推演 5 类本地异常假设（到期未交 / 超时确认 / 量额不足 / 结果不达标 / 缺少佐证），直观查看被冻结的下游步骤并与 AI 续写补救分支。[故事与异常推演](https://jayclock.github.io/Evidence/how-to/story-and-whatif)
- **CEL 派生与能力输出纪律**：通过 Google CEL 或边界角色 `capability-output` 声明金额、期限、数量和状态规则；模型投影自动将派生与能力输出字段移出接口入参，并支持显式编写 HTTP 422 / 409 与 `capabilityError` 负向验收场景。[锁定派生与能力输出](https://jayclock.github.io/Evidence/how-to/cel-derivation)
- **OpenAPI 3.1 投影与双门禁验收**：导出聚合、按 Context 拆分或按部署单元划分的 OpenAPI 3.1 契约（含 HAL / HAL-FORMS）；通过 `evidence test` 运行黑盒 HTTP 验收，支持 `regression`（基线回归）与 `dod`（增量验收）门禁及 `--stub-map` 分服务测试，并用固定版本 `oasdiff` 检查契约兼容性。[接入 CI 门禁](https://jayclock.github.io/Evidence/how-to/ci-gates)
- **可选 OTLP / Langfuse 观测与 Promptfoo 评测**：默认关闭遥测，支持按 `gen_ai.conversation.id` 与 `evidence.turn.id` 追踪内置 Pi 用量和工具轨迹，将审阅撤回、撤销、覆盖等隐式反馈回流至 Promptfoo 评测套件。[可观测性说明](https://jayclock.github.io/Evidence/how-to/observability)

---

## 5 分钟快速开始

### 方式一：体验桌面工作台

- **使用发布安装包**：前往 [GitHub Releases](https://github.com/JayClock/Evidence/releases) 下载对应平台（macOS Apple Silicon / Intel、Windows x64、Linux x64）的安装包与 SHA-256 校验清单。下载仓库压缩包（**Code → Download ZIP**）后，直接在桌面端打开 `examples/commodity-rfp`。
- **从源码启动**（需要 **Node.js ≥ 22.22.2** 与 **pnpm 12.16.1**）：

```sh
git clone https://github.com/JayClock/Evidence.git
cd Evidence
pnpm install
pnpm desktop
```

1. 在首页点击「打开本地项目」（`Cmd/Ctrl+O`），选择 `examples/commodity-rfp`。
2. 按 `Cmd/Ctrl+3` 打开「业务流」，选中「经询价报价签约」并点击「播放模拟」，沿询价、报价与订单核对货款和交付凭证。
3. 在订单步骤展开「系统自动核定 / 带出」，验证服务端计算总价 `15,000` 分；按 `Alt+D` 打开交付中心预览投影出的接口与验收清单。
4. 如需从自己的需求原文起草模型，按 `Cmd/Ctrl+,` 配置建模助手（内置 Pi、本地 Ollama 或本地 ACP CLI），完成后用 `Cmd/Ctrl+Enter` 保留修改或 `Cmd/Ctrl+Backspace` 撤回本轮补丁。

| 助手类型                    | 接入方式                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| **内置 Pi**                 | 选择厂商与模型，或添加本地端点（如 Ollama `http://127.0.0.1:11434/v1`，允许留空 Key）。      |
| **本地 ACP CLI**            | 在本机安装并登录 `claude-agent-acp`、`codex-acp` 或 `opencode acp`，在工作台测试握手后启用。 |
| **Cursor / Claude Desktop** | 启动目标客户端后保持 Evidence 编辑器打开，自动注册 `evidence-desktop` MCP stdio 工具。       |

### 方式二：在终端跑通 CLI 闭环

在已安装依赖的仓库根目录构建统一 CLI：

```sh
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

预期关键输出：

```text
商品询价与订单签约 (commodity-rfp) — 26 entities, 21 relationships, 12 rules
Model: commodity-rfp
PASSED: static model checks (not HTTP acceptance)
...
Deliverables synchronized (exact byte comparison; no files written).
```

修改模型后，运行 `pnpm evidence export --workspace examples/commodity-rfp` 生成最新交付物并用 Git 审阅差异；查看或刷新故事报告可用 `pnpm evidence story --workspace examples/commodity-rfp --export`。

### 运行 HTTP 黑盒验收

`examples/commodity-rfp` 内置了零依赖参考后端，无需手写或部署外部服务即可在本地 1 分钟跑通完整 HTTP 黑盒验收：

```sh
# 终端 1：启动零依赖参考后端（默认端口 8080）
pnpm example:commodity-rfp:server

# 终端 2：运行黑盒 HTTP 验收（含 422 拒收与 15,000 分总价断言）
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --verbose
```

也可以直接执行 `pnpm example:commodity-rfp:accept` 在临时端口一键验证。对自己的后端实现运行验收时，只需把 `--target` 替换为你的测试服务基址；验收运行器会发送真实 HTTP 请求、沿 `Location` 或 HAL 链接推进流程，并校验响应状态（包括手填总价时预期返回 HTTP `422`）与金额断言。

---

## 在同一模型中比较正常履约与异常分支

以货运调度案例 `examples/freight-dispatch` 为例，运单中的卸货回执直接关联到运费结算合同：

| 实际卸货时间                            | 故事中的结算结果                                                  |
| --------------------------------------- | ----------------------------------------------------------------- |
| **提前 8 小时**（`on-time-settlement`） | 运费 `85,000` 分，扣款 `0` 分，开票 `85,000` 分。                 |
| **逾期 26 小时**（`late-settlement`）   | 跨两个 24 小时计费区间各扣 `2,500` 分，实付及发票为 `80,000` 分。 |

<div align="center">
  <img src="apps/docs/public/media/story-whatif.jpg" alt="What-If 异常推演：查看被冻结的下游步骤并续写异常分支" width="90%" />
  <br />
  <sub>业务流第 8 步「卸货送达申请」：选择「超时确认」实时定位被冻结的后续步骤，并可让 AI 续写异常处置分支</sub>
</div>

---

## 7 个分级可运行示例

所有示例均位于 [`examples/`](examples/README.md)，包含模型源码、故事报告、OpenAPI 3.1 契约与 HTTP 验收套件，可通过 `pnpm examples:verify` 一键核对：

| 梯度                        | 案例目录                                                              | 核心模式与核对重点                                                                                          |
| --------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**               | [商品询价与订单签约](examples/commodity-rfp/README.md)                | 报价签约与直接签约双入口、CEL 总额派生、HTTP 422 拒收覆盖                                                   |
| **L2 · 多入口**             | [家庭装修服务](examples/home-renovation/README.md)                    | 多轮设计提案选择、定制 / 套餐 / 直接签约三条入口汇入同一开工流程                                            |
| **L2 · 一对多**             | [研发敏捷迭代交付](examples/sprint-delivery/README.md)                | 认领一次清单后逐条登记并去重核验多个用户故事                                                                |
| **L2 · 多对一**             | [组织内部绩效协议](examples/performance-agreement/README.md)          | 单份成果同时核销季度与年度指标，并在复核前拦截锁账（HTTP 409）                                              |
| **L3 · 凭证角色化**         | [内容专栏订阅与第三方代付](examples/column-subscription/README.md)    | 代付协议的划款回执通过 `plays_role` 扮演订阅协议的到账凭证                                                  |
| **L3 · 共享标的与角色扮演** | [在线视频会员订阅与自动续费](examples/video-vip-membership/README.md) | 共享套餐标的、`Party → role.party` 跨协议身份与 `Evidence → role.evidence` 多期代扣扮演，以及冷静期退款分支 |
| **L3 · 跨协议结算**         | [三方货运调度与托运履约](examples/freight-dispatch/README.md)         | 跨合同直连卸货与签收凭证、按时间阶梯扣款与发票金额分叉                                                      |

---

## 文档导航与仓库结构

### 在线文档站（中英双语）

完整用户手册托管于 [https://jayclock.github.io/Evidence/](https://jayclock.github.io/Evidence/)（支持本地运行 `pnpm docs:dev` 预览）：

| 主题                   | 中文入口                                                                                                                                                                                                                                                                                                                                                                                                                                                               | English                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 安装与环境准备         | [安装指南](https://jayclock.github.io/Evidence/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                     | [Installation](https://jayclock.github.io/Evidence/en/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 五分钟入门与第一个模型 | [五分钟体验](https://jayclock.github.io/Evidence/guide/quickstart) · [建立第一个模型](https://jayclock.github.io/Evidence/guide/first-model)                                                                                                                                                                                                                                                                                                                           | [Quickstart](https://jayclock.github.io/Evidence/en/guide/quickstart) · [First Model](https://jayclock.github.io/Evidence/en/guide/first-model)                                                                                                                                                                                                                                                                                                                                                                  |
| 核心概念               | [领域故事与履约建模法融合](https://jayclock.github.io/Evidence/concepts/domain-storytelling-and-fm) · [履约建模法与 `plays_role`](https://jayclock.github.io/Evidence/concepts/fulfillment-101) · [画布哲学](https://jayclock.github.io/Evidence/concepts/philosophy) · [三道关卡](https://jayclock.github.io/Evidence/concepts/three-gates)                                                                                                                           | [Storytelling & FM](https://jayclock.github.io/Evidence/en/concepts/domain-storytelling-and-fm) · [Fulfillment Modeling](https://jayclock.github.io/Evidence/en/concepts/fulfillment-101) · [Canvas Philosophy](https://jayclock.github.io/Evidence/en/concepts/philosophy) · [Three Gates](https://jayclock.github.io/Evidence/en/concepts/three-gates)                                                                                                                                                         |
| 实践指南               | [AI 与 MCP](https://jayclock.github.io/Evidence/how-to/ai-and-mcp) · [渐进建模](https://jayclock.github.io/Evidence/how-to/ingestion-and-progressive-modeling) · [CEL 与能力输出](https://jayclock.github.io/Evidence/how-to/cel-derivation) · [故事与 What-If](https://jayclock.github.io/Evidence/how-to/story-and-whatif) · [CI 门禁](https://jayclock.github.io/Evidence/how-to/ci-gates) · [排错 FAQ](https://jayclock.github.io/Evidence/how-to/troubleshooting) | [AI & MCP](https://jayclock.github.io/Evidence/en/how-to/ai-and-mcp) · [Progressive Modeling](https://jayclock.github.io/Evidence/en/how-to/ingestion-and-progressive-modeling) · [CEL & Capabilities](https://jayclock.github.io/Evidence/en/how-to/cel-derivation) · [Story & What-If](https://jayclock.github.io/Evidence/en/how-to/story-and-whatif) · [CI Gates](https://jayclock.github.io/Evidence/en/how-to/ci-gates) · [Troubleshooting](https://jayclock.github.io/Evidence/en/how-to/troubleshooting) |
| 参考手册               | [CLI](https://jayclock.github.io/Evidence/reference/cli) · [DSL & Schema](https://jayclock.github.io/Evidence/reference/dsl-schema) · [快捷键](https://jayclock.github.io/Evidence/reference/desktop-shortcuts) · [工作区结构](https://jayclock.github.io/Evidence/reference/workspace-layout) · [MCP 工具](https://jayclock.github.io/Evidence/reference/mcp-tools)                                                                                                   | [CLI](https://jayclock.github.io/Evidence/en/reference/cli) · [DSL & Schema](https://jayclock.github.io/Evidence/en/reference/dsl-schema) · [Shortcuts](https://jayclock.github.io/Evidence/en/reference/desktop-shortcuts) · [Workspace](https://jayclock.github.io/Evidence/en/reference/workspace-layout) · [MCP Tools](https://jayclock.github.io/Evidence/en/reference/mcp-tools)                                                                                                                           |

### 仓库目录概览

```text
├── apps/
│   ├── cli/          # 统一 evidence CLI（check / story / export / test / diff）
│   ├── desktop/      # Electron + React Flow 桌面建模工作台
│   └── docs/         # VitePress 中英双语用户文档站
├── libs/             # Schema、图谱与检查核心、CEL、OpenAPI 投影、HTTP 验收、MCP、Pi Agent 与评测
├── examples/         # 7 个分级可运行业务工作区
├── docs/             # 工程规范（API 投影、工作区约定、可观测性）
└── openwiki/         # 自动生成的源码架构 Wiki（contrib 索引）
```

---

## 参与贡献与社区

- [贡献指南](CONTRIBUTING.md)（[English](CONTRIBUTING.en.md)）· [开发环境说明](ENVIRONMENT.md) · [源码 Wiki](openwiki/quickstart.md) · [Agent Promptfoo 评测](libs/evidence-evals/README.md)
- [版本变更 (Changelog)](CHANGELOG.md) · [产品路线图 (Roadmap)](ROADMAP.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md) · [获取支持](SUPPORT.md)
- 本项目基于 [MIT License](LICENSE) 开源。
