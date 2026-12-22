<div align="center">

<img src="apps/docs/public/logo.svg" alt="Evidence Logo" width="72" height="72" />

# Evidence

**The Pencil for Backend Architecture** · AI 原生业务建模与黑盒验收工作台

[English](README.en.md) · [在线文档](https://evidence-modeling.github.io/Evidence/) · [五分钟体验](https://evidence-modeling.github.io/Evidence/guide/quickstart) · [分级案例](docs/examples.md) · [下载安装包](https://github.com/evidence-modeling/Evidence/releases)

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/evidence-modeling/Evidence/actions/workflows/ci.yml/badge.svg)](https://github.com/evidence-modeling/Evidence/actions/workflows/ci.yml)
[![Docs](https://github.com/evidence-modeling/Evidence/actions/workflows/docs.yml/badge.svg)](https://evidence-modeling.github.io/Evidence/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.22.2-339933?logo=node.js&logoColor=white)](ENVIRONMENT.md)
[![pnpm](https://img.shields.io/badge/pnpm-12.16.1-F69220?logo=pnpm&logoColor=white)](pnpm-workspace.yaml)

</div>

---

全栈工程师与 AI 编码让“写代码”越来越快，但软件研发依然频繁卡在两件事上：**① 需求定义是否一致**、**② 写出来的代码是否真正符合需求**。以常见的 CRM 系统为例：管理层关心目标达成与可视化看板，一线销售关心客户拜访记录里要填哪些表单字段，研发人员则盯着数据库建表和 CRUD 接口——大家都在热烈讨论，却经常没有讨论到点上。

换个视角来看，CRM 的核心本质其实是**管理者与一线销售之间的一份 KPI 约定**：销售日常上传的客户拜访与联系记录，是在构建证明自己达成目标的**凭证**；而季度考核与年度考核，本质上是引用这些联系凭证与季度记录来核算最终结果。围绕「**约定 → 凭证 → 引用与核算**」这套事实主线，管理层、业务方与技术团队天然容易达成一致（参见可运行案例 [销售绩效协议](https://github.com/evidence-modeling/example-performance-agreement)）。

**Evidence** 是一个**不负责写业务代码**、专注业务逻辑分析的建模工作台。它通过底层 **Schema 核心协议（FM + CEL）** 约束业务，结构化产出系统必须记录哪些核心凭证数据、数据之间如何相互引用、以及哪些数值必须由服务端核算，沉淀出一份**无歧义的数据与履约模型**；随后再从同一份模型投影出 **OpenAPI 3.1 契约** 与 **端到端 HTTP 黑盒验收套件**，为任意语言栈的实现提供不可伪造的交付基线。

<div align="center">
  <a href="https://evidence-modeling.github.io/Evidence/#overview">
    <picture>
      <source type="image/jpeg" srcset="apps/docs/public/media/overview.jpg" />
      <img src="apps/docs/public/diagrams/workflow-zh.svg" alt="扣款 39 元后，平台凭什么开通专栏？" width="90%" />
    </picture>
  </a>
  <br />
  <a href="https://evidence-modeling.github.io/Evidence/#overview">观看演示 · 扣款 39 元后，平台凭什么开通专栏？</a>
</div>

---

## 为什么是「后端架构的 Pencil」？

前端 Design-to-Code 工具（如 Pencil）通过底层 UI DSL 打通设计稿与像素级代码还原；Evidence 将这套「核心契约驱动 + 可视化共创 + 闭环验收」的工程思路映射到业务逻辑与后端架构：

| 闭环阶段                    | 前端 Design-to-Code（如 Pencil）               | Evidence（业务与后端架构）                                                                                                 |
| --------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **1. 底层核心协议**         | 底层 `.pen` UI DSL 契约规范                    | 底层 **Schema 核心协议**：严格定义记录哪些核心凭证、跨单据引用链与 CEL 计算规则                                            |
| **2. 可视化导览与 AI 共创** | 画布按 DSL 渲染；AI 修改 DSL 间接调整设计稿    | **React Flow** 确定性渲染业务全景导览，人类通过空间选区与对话开展 AI 建模与问答（不手改底层 JSON）                         |
| **3. 下游工程契约**         | 基于 DSL 生成前端 UI 代码                      | 标准 **OpenAPI 3.1**，可选 TypeScript 类型和基于故事的 HTTP、MSW 场景回放                                                  |
| **4. 端到端验证闭环**       | 用视觉模型对比截图与设计稿，迭代修到像素级还原 | 编译为黑盒 **HTTP 验收流水线**（借鉴 Hurl 声明式验证思路，内置 `evidence test` 与自动生成的 Bruno 集合），驱动实现迭代校准 |

## 为什么选择 Evidence？

| 维度                | 传统手工开发                            | 自然语言 Spec + 放手式 AI 编码                     | Evidence 履约建模驱动                                                             |
| ------------------- | --------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------- |
| **需求与抽象**      | 实体耦合于特定 ORM / 框架，文档长期滞后 | 靠长篇自然语言 Spec 约定规则，易歧义且随上下文漂移 | **语言无关的履约原语**：上下文、角色、合同、请求、确认与凭证                      |
| **安全与派生边界**  | 校验规则散落各处，易漏掉入参覆盖防护    | 靠提示词提醒别信任前端，仍易把金额/状态暴露为入参  | **API 入参物理隔离 + 422 用例**：派生字段只读出参，越权覆盖自动拦截               |
| **人机协作方式**    | 缺乏结构化共同语言                      | 手工维护巨型 Markdown Spec，人类逐行审查生成代码   | **全景剧本与批量批注**，AI 修改自动生效，可按轮回退                               |
| **Coding 验收依据** | 实现与自写单测耦合，难独立证明          | 让同一 AI 读 Spec 写实现再写单测，测试容易迁就实现 | **以 API 设计作外部黑盒考卷**：OpenAPI 3.1 + HTTP 端到端验收 + `oasdiff` 与双门禁 |

## 端到端工作流

```mermaid
flowchart LR
  A[业务约定 / 需求] --> B[AI 建模 & Schema 约束]
  B --> C[React Flow 导览 & 对话审阅]
  C -->|自动生效并审阅故事| D[静态检查与业务演练]
  C -->|批注或回退 Checkpoint| B
  D --> E["发布 OpenAPI 3.1、实现任务和 HTTP 验收计划"]
  E --> F[按卡片与交互说明实现前后端]
  E --> G[核对 API 兼容性]
  F --> H[测试部署上的 HTTP 验收]
  H -->|服务端失败断言| F
  E --> I[从发布的 JSON 离线重建 Markdown]
```

> 前后端共用一份业务模型。Evidence 通过 HTTP 验证服务的权限、核算结果和拒绝条件。产品团队自行选择技术栈，在自己的仓库维护界面与 UI 自动化测试。
>
> 延伸阅读：[宏观确定性，微观灵活性（理念总览）](https://evidence-modeling.github.io/Evidence/concepts/ai-coding-paradigm) · [用 Evidence 驱动 AI Coding（实战工作流）](https://evidence-modeling.github.io/Evidence/how-to/ai-coding-workflow)

## 核心能力

- **假设驱动的故事审阅**。从口述、合同或蓝图起草主线，标明实质假设、现实备选和争议凭证。拍板后后台验证已解锁的契约前缀。[建模指南](https://evidence-modeling.github.io/Evidence/how-to/ingestion-and-progressive-modeling)
- **AI 原生工作台与受控算子**：支持内置 Pi（云端模型或无 Key 本地 Ollama 等 OpenAI 兼容端点）、本地 ACP CLI（`claude-agent-acp`、`codex-acp`、`opencode acp`），以及 Cursor / Claude Desktop 通过桌面 MCP 桥 连接当前选区。所有写入均为原子补丁，支持逐轮审阅与撤销。[配置 AI 与 MCP](https://evidence-modeling.github.io/Evidence/how-to/ai-and-mcp)
- **故事回放与 What-If 异常推演**：离线重放带业务时钟和旁白（`narration`）的领域故事；在任意履约请求处推演 5 类本地异常假设（到期未交 / 超时确认 / 量额不足 / 结果不达标 / 缺少佐证），直观查看被冻结的下游步骤并与 AI 续写补救分支。[故事与异常推演](https://evidence-modeling.github.io/Evidence/how-to/story-and-whatif)
- **CEL 派生与能力输出纪律**：用 `fact` 记录凭证自身形成的事实，用 `reference` 追溯上游字段。通过 Google CEL 或边界角色 `capability-output` 声明金额、期限、数量和状态规则。模型投影自动将派生与能力输出字段移出接口入参，自动派生 HTTP 422 / 409 与能力错误负向校验，并支持在规则上声明 `counterexamples` 反例。[锁定派生与能力输出](https://evidence-modeling.github.io/Evidence/how-to/cel-derivation)
- **前后端交接与服务验收**。从 `.evidence/INDEX.md` 领取任务，按能力卡和业务调用说明实现。用离线 Scalar 查阅 HAL OpenAPI 3.1 契约，用官方 Bruno CLI 回放已映射的请求，用 `evidence test` 验收服务。桌面保存与 `evidence export --watch` 会同步发布物。[工作区布局与迁移](https://evidence-modeling.github.io/Evidence/reference/workspace-layout)
- **可选 OTLP / Langfuse 观测与 Promptfoo 评测**：默认关闭遥测，支持按 `gen_ai.conversation.id` 与 `evidence.turn.id` 追踪内置 Pi 用量和工具轨迹，将审阅撤回、撤销、覆盖等隐式反馈回流至 Promptfoo 评测套件。[可观测性说明](https://evidence-modeling.github.io/Evidence/how-to/observability)

---

## 5 分钟快速开始

### 方式一：体验桌面工作台

- **使用发布安装包**：前往 [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases) 下载对应平台（macOS Apple Silicon / Intel、Windows x64、Linux x64）的安装包与 SHA-256 校验清单。在[商品询价示例仓库](https://github.com/evidence-modeling/example-commodity-rfp)点击 **Code → Download ZIP**，解压下载的文件。
- **从源码启动**（需要 **Node.js ≥ 22.22.2** 与 **pnpm 12.16.1**）：

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install
pnpm examples:fetch commodity-rfp
pnpm desktop
```

1. 在首页点击「打开本地项目」（`Cmd/Ctrl+O`），选择解压后包含 `.evidence/` 的目录。若从源码启动，选择 `examples/commodity-rfp`。
2. 按 `Cmd/Ctrl+3` 打开「业务流」，选中「经询价报价签约」并点击「播放模拟」，沿询价、报价与订单核对货款和交付凭证。
3. 在订单步骤展开「系统自动核定 / 带出」，验证服务端计算总价 `15,000` 分；按 `Alt+D` 打开交付中心预览投影出的接口与验收清单。
4. 在首页粘贴业务原文并开始 AI 起草。在审核台拍板假设、核对争议举证或选择第二例子。可从 Checkpoint 回退业务修改，再保存到本地项目。

| 助手类型                    | 接入方式                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------- |
| **内置 Pi**                 | 选择厂商与模型，或添加本地端点（如 Ollama `http://127.0.0.1:11434/v1`，允许留空 Key）。              |
| **本地 ACP CLI**            | 在本机安装并登录 `claude-agent-acp`、`codex-acp` 或 `opencode acp`，在工作台测试握手后启用。         |
| **Cursor / Claude Desktop** | 保持项目打开，在 **文件 → 注册或更新 MCP 客户端…** 确认注册并重载客户端。Evidence 重启后需重新确认。 |

### 方式二：在终端跑通 CLI 闭环

按上面的步骤克隆 Evidence 并运行 `pnpm install`。在 Evidence 根目录执行 CLI 和参考服务命令。`examples:fetch` 按 [examples.lock.json](examples.lock.json) 指定的提交获取示例。

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

预期关键输出：

```text
商品询价与订单签约 (commodity-rfp) — 27 entities, 24 relationships, 11 rules
Model: commodity-rfp
PASSED: static model checks (not HTTP acceptance)
...
Deliverables synchronized (exact byte comparison; no files written).
```

修改模型后，运行 `pnpm evidence export --workspace examples/commodity-rfp` 重新生成交付物，用 `git -C examples/commodity-rfp diff` 审阅差异。完整导出会把故事和旅程写入 `.evidence/stories/stories.json`，在 `.evidence/markdown.json` 记录导出范围和输入摘要。保留同次发布的 JSON 及其相对路径，即可用 `evidence render --workspace <dir>` 离线重建该范围的 Markdown。用 `evidence render --workspace <dir> --report <stage>` 从已脱敏的报告 JSON 重建单份报告，无需访问模型或服务。[重建与回退说明](https://evidence-modeling.github.io/Evidence/reference/workspace-layout#迁移已有工作区)

完整导出默认生成三个受管 GitHub Actions 工作流。只更新工作流时用 `evidence export --github-only`。CI 在已授权的测试服务上运行 HTTP 验收，报告默认写入 `.evidence/reports/`。[CI 门禁与授权参数](https://evidence-modeling.github.io/Evidence/how-to/ci-gates)

### 后端部署前调试签约

开发产物默认关闭。商品询价示例已在 `.evidence/config.json` 的 `delivery.development` 中启用全部三个目标。自己的工作区可按需[选择类型、HTTP 或 MSW](apps/docs/reference/workspace-layout.md#可选开发产物)。

```sh
pnpm evidence export --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence mock --workspace examples/commodity-rfp --flow direct-order --port 4010
```

按[采购演示](apps/docs/guide/examples.md#采购签约与场景回放)读取 `delivery/development/types/api.d.ts`，用 HTTP 或 MSW 回放 4,500 分的签约和禁止填写总价的 `422` 场景。类型来自 OpenAPI，同一版验收计划提供流程和样例事实。接入真实服务时停止回放，切换地址和身份。带 `X-Evidence-Mock: 1` 的响应不能通过服务验收。旧计划即使不开启生成也需[完整重导出](apps/docs/reference/workspace-layout.md#迁移已有工作区)。

### 运行 HTTP 黑盒验收

`examples/commodity-rfp` 内置了零依赖参考后端，无需手写或部署外部服务即可在本地 1 分钟跑通完整 HTTP 黑盒验收：

```sh
# 终端 1：启动零依赖参考后端（默认端口 8080）
pnpm example:commodity-rfp:server

# 终端 2：加载只供本地使用的两个测试主体，运行黑盒 HTTP 验收
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

两条签约路径都提交货号、数量和单价。报价签约还要沿报价详情中的 HAL 链接提交与报价一致的条款。服务端核算两笔订单，分别为 4,500 分和 15,000 分，调用方填写 `total_amount_minor` 时返回 HTTP 422。

运行 `pnpm example:commodity-rfp:accept` 可在临时端口回放 HTTP 验收。执行器沿 `Location` 和 HAL 链接推进，核对两次签约的状态与金额。测试自己的后端时，用 `--target` 指定服务基址。

从 `.evidence/INDEX.md` 进入 `delivery/implementation/tasks.md`，按 `plan.json` 分派任务。前端可查 `interactions.md`，也可运行 `pnpm evidence context 'direct-order#sign' --flow direct-order --workspace examples/commodity-rfp --audience frontend`，核对采购方能提交的字段、可读取的总价和后续操作。以当前响应中的 HAL 关系判断可用动作。页面何时、如何显示总价，由[产品团队自己的测试](apps/docs/how-to/ai-coding-workflow.md)确认。

---

## 在同一模型中比较正常履约与异常分支

以货运调度案例 `examples/freight-dispatch` 为例，运单中的卸货回执直接关联到运费结算合同：

| 实际卸货时间                            | 故事中的结算结果                                                  |
| --------------------------------------- | ----------------------------------------------------------------- |
| **提前 8 小时**（`on-time-settlement`） | 运费 `85,000` 分，扣款 `0` 分，开票 `85,000` 分。                 |
| **逾期 26 小时**（`late-settlement`）   | 跨两个 24 小时计费区间各扣 `2,500` 分，实付及发票为 `80,000` 分。 |

<div align="center">
  <a href="https://evidence-modeling.github.io/Evidence/how-to/story-and-whatif#freight">
    <picture>
      <source type="image/jpeg" srcset="apps/docs/public/media/freight.jpg" />
      <img src="apps/docs/public/diagrams/workflow-zh.svg" alt="货主签收后，晚到 26 小时的运费如何从 850 元降至 800 元？" width="90%" />
    </picture>
  </a>
  <br />
  <a href="https://evidence-modeling.github.io/Evidence/how-to/story-and-whatif#freight">观看演示 · 货主签收后，晚到 26 小时的运费如何从 850 元降至 800 元？</a>
</div>

---

## 业务领域案例

[案例索引](docs/examples.md)列出 14 个业务案例和两个工程工作流，各有独立仓库。在 Evidence 根目录运行 `pnpm examples:fetch` 获取全部案例后，即可运行下方命令。用 `pnpm examples:verify` 校验模型、故事、OpenAPI 3.1 契约和 HTTP 验收套件。

| 梯度                                | 案例仓库                                                                                         | 核心模式与核对重点                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**                       | [商品询价与订单签约](https://github.com/evidence-modeling/example-commodity-rfp)                 | 报价签约与直接签约双入口、CEL 总额派生、HTTP 422 拒收覆盖                                                                                                |
| **L2 · 时间窗**                     | [场地预订与阶梯退改](https://github.com/evidence-modeling/example-venue-booking-cancellation)    | 按 72 / 24 小时阶梯退押金，已核销拒绝取消，超售后升级并赔付差价。                                                                                        |
| **L2 · 一对多**                     | [研发敏捷迭代交付](https://github.com/evidence-modeling/example-sprint-delivery)                 | 认领一次清单后逐条登记并去重核验多个用户故事                                                                                                             |
| **L2 · 多对一**                     | [销售绩效协议](https://github.com/evidence-modeling/example-performance-agreement)               | 一份大客户签约凭证同时核销季度和年度销售 KPI；复核前禁止锁账（HTTP 409）                                                                                 |
| **L2 · 规则反例**                   | [官网改版设计与源文件交付](https://github.com/evidence-modeling/example-network)                 | 沿 17 步旅程核对定金、定稿和尾款的前置条件，以及两轮免费大改的次数限制。                                                                                 |
| **L2 · 周期计费**                   | [SaaS 周期用量计费](https://github.com/evidence-modeling/example-saas-usage-billing)             | 多笔用量按账期核销，超额分档计价，欠费冻结与补缴恢复。                                                                                                   |
| **L3 · 凭证核验**                   | [保险理赔与复议](https://github.com/evidence-modeling/example-insurance-claim)                   | 核对报案、定损与费用票据，按免赔额、比例和上限赔付，支持拒赔后补件复议。                                                                                 |
| **L3 · 多协议出版协作与凭证角色化** | [内容专栏订阅与多协议出版协作](https://github.com/evidence-modeling/example-column-subscription) | 统一 `role.payment-proof` 经 `plays_role` 接入第三方代付与预付费扣款双渠道；覆盖 `pre_contract` 立项门槛、跨合同版税结算、编辑目标驳回与断更退赔递归边界 |
| **L3 · 共享标的与角色扮演**         | [在线视频会员订阅与自动续费](https://github.com/evidence-modeling/example-video-vip-membership)  | 共享套餐标的、`Party → role.party` 跨协议身份与 `Evidence → role.evidence` 多期代扣扮演，以及冷静期退款分支                                              |
| **L3 · 跨协议结算**                 | [三方货运调度与托运履约](https://github.com/evidence-modeling/example-freight-dispatch)          | 跨合同直连卸货与签收凭证、按时间阶梯扣款与发票金额分叉                                                                                                   |
| **L3 · 多渠道协商**                 | [多渠道零售](https://github.com/evidence-modeling/example-multi-channel-retail)                  | 多商品组合定价、企业多轮反要约、统一采购订单、逾期退款与 HTTP 422 覆盖拒绝                                                                               |
| **L3 · 领域自治与跨上下文**         | [房屋装修招标与施工履约](https://github.com/evidence-modeling/example-home-renovation)           | 从房产 URI 发起设计招标，再按中选方案签约与验收，核对写入归属与整树 ETag。                                                                               |
| **L3 · 异步检测**                   | [第三方合规检测委托](https://github.com/evidence-modeling/example-lab-testing-commission)        | 资质与采样交接门槛、第三方回调与结果轮询、引用原样品复检。                                                                                               |
| **L4 · 四方协作与医保结算**         | [门诊处方外配与医保结算](https://github.com/evidence-modeling/example-outpatient-dispensing)     | 跨三份约定追溯外配处方，核对院内审方与药店复核，以医保结算回执作为费用分担凭证，结清个人应付部分后发药。                                                 |

## 工程工作流专题

- [起草练习场](https://github.com/evidence-modeling/example-ingestion-playground)：用公开合同、服务蓝图和口头需求演练首轮起草、批注和回退。
- [订单契约演进](https://github.com/evidence-modeling/example-order-evolution)：用 `pnpm example:order-evolution:diff` 查看契约变更，用 `pnpm example:order-evolution:accept` 跑回归与增量双门禁。
- [分服务验收](https://github.com/evidence-modeling/example-freight-dispatch)：用 `pnpm example:freight-dispatch:accept-scoped` 把托运依赖映射到 HTTP 测试替身，只验收结算。
- [跨语言验收](https://github.com/evidence-modeling/example-commodity-rfp)：用 `pnpm example:commodity-rfp:accept-python` 对 Python 标准库后端运行同一套验收。

---

## 文档导航与仓库结构

### 在线文档站（中英双语）

完整用户手册托管于 [https://evidence-modeling.github.io/Evidence/](https://evidence-modeling.github.io/Evidence/)（支持本地运行 `pnpm docs:dev` 预览）：

| 主题                   | 中文入口                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | English                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 安装与环境准备         | [安装指南](https://evidence-modeling.github.io/Evidence/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | [Installation](https://evidence-modeling.github.io/Evidence/en/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 五分钟入门与第一个模型 | [五分钟体验](https://evidence-modeling.github.io/Evidence/guide/quickstart) · [建立第一个模型](https://evidence-modeling.github.io/Evidence/guide/first-model) · [AI Coding 端到端实录](https://evidence-modeling.github.io/Evidence/guide/ai-coding-walkthrough)                                                                                                                                                                                                                                                                                                                                                                                  | [Quickstart](https://evidence-modeling.github.io/Evidence/en/guide/quickstart) · [First Model](https://evidence-modeling.github.io/Evidence/en/guide/first-model) · [AI Coding Walkthrough](https://evidence-modeling.github.io/Evidence/en/guide/ai-coding-walkthrough)                                                                                                                                                                                                                                                                                                                                                                                                      |
| 核心概念               | [宏观确定性，微观灵活性](https://evidence-modeling.github.io/Evidence/concepts/ai-coding-paradigm) · [领域故事与履约建模法融合](https://evidence-modeling.github.io/Evidence/concepts/domain-storytelling-and-fm) · [履约建模法与 `plays_role`](https://evidence-modeling.github.io/Evidence/concepts/fulfillment-101) · [统一语言、模型到 API 绑定](https://evidence-modeling.github.io/Evidence/concepts/model-to-api-binding) · [画布哲学](https://evidence-modeling.github.io/Evidence/concepts/philosophy) · [三道关卡](https://evidence-modeling.github.io/Evidence/concepts/three-gates)                                                    | [Macro Determinism](https://evidence-modeling.github.io/Evidence/en/concepts/ai-coding-paradigm) · [Storytelling & FM](https://evidence-modeling.github.io/Evidence/en/concepts/domain-storytelling-and-fm) · [Fulfillment Modeling](https://evidence-modeling.github.io/Evidence/en/concepts/fulfillment-101) · [Language, Model to API](https://evidence-modeling.github.io/Evidence/en/concepts/model-to-api-binding) · [Canvas Philosophy](https://evidence-modeling.github.io/Evidence/en/concepts/philosophy) · [Three Gates](https://evidence-modeling.github.io/Evidence/en/concepts/three-gates)                                                                     |
| 实践指南               | [AI 与 MCP](https://evidence-modeling.github.io/Evidence/how-to/ai-and-mcp) · [故事优先建模](https://evidence-modeling.github.io/Evidence/how-to/ingestion-and-progressive-modeling) · [CEL 与能力输出](https://evidence-modeling.github.io/Evidence/how-to/cel-derivation) · [故事与 What-If](https://evidence-modeling.github.io/Evidence/how-to/story-and-whatif) · [用 Evidence 驱动 AI Coding](https://evidence-modeling.github.io/Evidence/how-to/ai-coding-workflow) · [CI 门禁](https://evidence-modeling.github.io/Evidence/how-to/ci-gates) · [排错 FAQ](https://evidence-modeling.github.io/Evidence/how-to/troubleshooting)            | [AI & MCP](https://evidence-modeling.github.io/Evidence/en/how-to/ai-and-mcp) · [Story-First Modeling](https://evidence-modeling.github.io/Evidence/en/how-to/ingestion-and-progressive-modeling) · [CEL & Capabilities](https://evidence-modeling.github.io/Evidence/en/how-to/cel-derivation) · [Story & What-If](https://evidence-modeling.github.io/Evidence/en/how-to/story-and-whatif) · [AI Coding Workflow](https://evidence-modeling.github.io/Evidence/en/how-to/ai-coding-workflow) · [CI Gates](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates) · [Troubleshooting](https://evidence-modeling.github.io/Evidence/en/how-to/troubleshooting)      |
| 参考手册               | [CLI](https://evidence-modeling.github.io/Evidence/reference/cli) · [DSL & Schema](https://evidence-modeling.github.io/Evidence/reference/dsl-schema) · [快捷键](https://evidence-modeling.github.io/Evidence/reference/desktop-shortcuts) · [工作区结构](https://evidence-modeling.github.io/Evidence/reference/workspace-layout) · [MCP 工具](https://evidence-modeling.github.io/Evidence/reference/mcp-tools)                                                                                                                                                                                                                                  | [CLI](https://evidence-modeling.github.io/Evidence/en/reference/cli) · [DSL & Schema](https://evidence-modeling.github.io/Evidence/en/reference/dsl-schema) · [Shortcuts](https://evidence-modeling.github.io/Evidence/en/reference/desktop-shortcuts) · [Workspace](https://evidence-modeling.github.io/Evidence/en/reference/workspace-layout) · [MCP Tools](https://evidence-modeling.github.io/Evidence/en/reference/mcp-tools)                                                                                                                                                                                                                                           |
| 架构与流水线（C4）     | [系统架构总览](https://evidence-modeling.github.io/Evidence/architecture/) · [Schema 与 IO](https://evidence-modeling.github.io/Evidence/architecture/schema-and-io) · [模型与 CEL](https://evidence-modeling.github.io/Evidence/architecture/model-and-derivation) · [OpenAPI 投影](https://evidence-modeling.github.io/Evidence/architecture/api-projection) · [验收与门禁](https://evidence-modeling.github.io/Evidence/architecture/acceptance-and-gates) · [Living C4 治理](https://evidence-modeling.github.io/Evidence/architecture/living-docs) · [Agent Harness](https://evidence-modeling.github.io/Evidence/architecture/agent-harness) | [Architecture Overview](https://evidence-modeling.github.io/Evidence/en/architecture/) · [Schema & IO](https://evidence-modeling.github.io/Evidence/en/architecture/schema-and-io) · [Model & CEL](https://evidence-modeling.github.io/Evidence/en/architecture/model-and-derivation) · [API Projection](https://evidence-modeling.github.io/Evidence/en/architecture/api-projection) · [Acceptance](https://evidence-modeling.github.io/Evidence/en/architecture/acceptance-and-gates) · [Living C4](https://evidence-modeling.github.io/Evidence/en/architecture/living-docs) · [Agent Harness](https://evidence-modeling.github.io/Evidence/en/architecture/agent-harness) |

![Evidence 系统上下文，展示建模师、工程师、CI 和外部系统](https://evidence-modeling.github.io/Evidence/diagrams/c4/static/zh/index.png)

[在 LikeC4 中浏览中文系统上下文](https://evidence-modeling.github.io/Evidence/diagrams/c4/zh/index.html#/view/index/)

### 仓库目录概览

```text
├── apps/
│   ├── cli/          # 统一 evidence CLI（check / story / export / test / diff）
│   ├── desktop/      # Electron + React Flow 桌面建模工作台
│   └── docs/         # VitePress 中英双语用户文档站（含双语 C4 架构图）
├── libs/             # 各分层库包（完整拓扑与边界见 docs/architecture/）
├── examples.lock.json # 记录各示例仓库的提交，按需获取到本地 examples/ 目录
├── docs/             # LikeC4 单模型源（docs/architecture/）与工程规范
└── openwiki/         # 自动生成的源码架构 Wiki（contrib 索引）
```

---

## 参与贡献与社区

- [贡献指南](CONTRIBUTING.md)（[English](CONTRIBUTING.en.md)）· [开发环境说明](ENVIRONMENT.md) · [源码 Wiki](openwiki/quickstart.md) · [Agent Promptfoo 评测](libs/evidence-evals/README.md)
- [版本变更 (Changelog)](CHANGELOG.md) · [产品路线图 (Roadmap)](ROADMAP.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md) · [获取支持](SUPPORT.md)
- 本项目基于 [MIT License](LICENSE) 开源。
