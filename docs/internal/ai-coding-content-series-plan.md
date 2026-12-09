# Evidence 文档与文章系列实施方案：宏观确定性、业务绑定与 AI Coding 闭环

> 状态：已结合最新代码实践更新并落地至 `apps/docs/` 与仓库开源文档（内部设计文档）  
> 适用仓库：`Evidence-Framework`（`apps/docs/` 中英双语文档站 + 仓库开源文档 + 对外技术专栏/社区长文）  
> 落位说明：本方案存放于 `docs/internal/`（`tools/docs/check-docs-drift.mjs` 允许的内部规范目录），不影响 `pnpm docs:check` 门禁。

## 1. 背景与顶层核心命题

当前 `apps/docs/` 已经把 **Evidence 是什么**（`concepts/philosophy.md`、`concepts/fulfillment-101.md`、`concepts/three-gates.md`）、**上游如何建模**（`how-to/`）以及 **Evidence 自身如何用 Harness 防漂移**（`architecture/agent-harness.md`）阐述得很完整，但存在两处明显断层：

1. **缺少方法论总览视角**：读者容易把“履约建模”“OpenAPI 投影”“黑盒 HTTP 验收”“Agent Harness”看成四个割裂的功能，缺少一根把它们串起来的 AI 时代研发控制面主线。
2. **缺少下游 AI Coding 消费闭环**：现有 `how-to/` 集中在“建模与 CI 门禁”，缺少指导研发团队把 `.evidence/` 导出产物喂给 Coding Agent（Claude Code / Cursor / Codex）进行上下文切片与增量交付的实战指南。

本系列文章整合五组核心素材，提炼出统一的总命题：

> **宏观确定性，微观灵活性**：人类掌控宏观（做什么 `What`、按什么顺序 `Order`、用什么方法论 `Methodology`）；Evidence 将业务共识固化为强类型 Schema（FM v11 + CEL），确定性投影出 OpenAPI 3.1 契约与不可篡改的黑盒 HTTP 验收套件（`Verification`），成为下游的 Agent First Workspace；微观实现（`How`）完全交由任意语言栈的研发或 AI Coding Agent 在约束内自由发挥。

### 素材融合与职责映射

| 思想来源                         | 吸收的核心概念                                                                                                                                                   | 在 Evidence 中的工程载体                                                                                                                                                                                                                                                                    |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`asnowwolf/meta-project-poc`** | 宏观确定性/微观灵活性、三类开发范式对比、Human Gate（`review`/`auto`/`override`）                                                                                | 吸收顶层分工骨架，但刻意超越其“全链路 Markdown 工件易漂移”与“瀑布 6 阶段全包”的局限，以强类型 Schema + 黑盒验收替代文本流转                                                                                                                                                                 |
| **《如何落地业务建模》**         | 统一语言 ↔ 领域模型 ↔ RESTful API 强绑定、履约建模法、不可变凭证（CR）                                                                                         | `.evidence/model/` 作为单一真相源（仓库即规范），确定性投影资源 URI、HAL 超媒体链接与只读派生字段                                                                                                                                                                                           |
| **《Agent 驾驭工程之美》**       | 双层循环（外层 PDCA + 内层 Steering Loop）、四个子系统、推断型 vs 计算型分离、渐进式信息披露、示例锚定、最小干预与反橡皮图章、Agent First Workspace、13 种坏味道 | 将 `.evidence/` 产物定义为下游编码 Agent 的外部 Harness 底座：`.evidence/INDEX.md`、`AGENTS.md` 受管区块、`index/slices/<sliceKey>.json` 与 `release/topology.json` 作渐进式 Guides；slice Bruno、`triage.json`、桌面端工程视角原位联调（`Shift+D`）与原生 `evidence test` 作计算型 Sensors |
| **Evidence 现有边界与最新实践**  | 只锁外边界（What + Order + Verification），不锁内部（How）；全量自动交付 + HAL-only 契约 + 6 步 HTTP 管道秩序 + 渐进式工作区索引                                 | 不生成业务代码、不绑定 ORM/表结构/语言栈；支持 `evidence export --watch` 与桌面端自动同步 `release/` 与全量 `acceptance/`（含 `evidence-output-digests.json` 外部修改保护），统一 `application/hal+json` 媒体类型与 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 主体认证                            |

> **内容独立性红线（强制约束）**：上表所列思想来源**仅用于本内部规划文档的思路对齐**。所有最终发布的正文（无论是 `apps/docs/` 官方文档站还是对外社区/专栏长文）**一律不得出现任何外部素材来源信息**——不点名、不引用、不链接外部仓库、课程、书名或参考文章目录，全部内化为 Evidence 自身的原生工程理念与通用架构语言。

## 2. 与现有文档的边界切割（严格去重原则）

为避免文档站内容重复与维护漂移，新增系列必须遵守以下边界：

| 已有文档                                  | 已有核心内容（禁止大段重写）                                                                                             | 新系列的处理方式                                                                                                                                                        |
| :---------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/docs/architecture/agent-harness.md` | **造 Evidence 用的 Harness**：内置 Pi 运行时约束、Zod `.strict()` 算子、Promptfoo 回归/消融、仓库 17 个 `boundary-drill` | **视角严格切割**：新系列只写**用 Evidence 给下游业务 AI Coding 提供的外部业务 Harness**，需要底层机制时内链至该页                                                       |
| `apps/docs/concepts/philosophy.md`        | 为什么做 Evidence（CRM KPI 例子）、“后端架构的 Pencil”类比、React Flow 确定性布局与空间指针                              | 保留产品与画布哲学定位；总览页聚焦“AI 时代研发范式与人机分工”，并内链至 `philosophy.md`                                                                                 |
| `apps/docs/concepts/three-gates.md`       | 静态检查、离线故事推演、运行时 HTTP 验收的职责对照表与排错法则                                                           | 下游 AI Coding 指南直接引用三道关卡命令与定位法则，不重复解释门禁定义                                                                                                   |
| `apps/docs/how-to/ci-gates.md`            | GitHub Actions 集成、`export --verify`、`oasdiff`、`regression`/`dod` 双门禁配置                                         | 下游 AI Coding 指南聚焦本地开发循环与上下文切片，CI 落地直接内链至 `ci-gates.md`                                                                                        |
| `README.md` / `README.en.md`              | 产品首屏、“后端架构的 Pencil”、5 分钟跑通体验                                                                            | **保持产品直觉**，在顶部定位与导航中补入理念总览与 AI Coding 实战入口，并同步最新自动交付索引、`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 可直接运行示例及工程视角原位联调说明 |

## 3. 文章系列全景规划（4 篇主文 + 对外连载改写）

整个系列收敛为 **4 篇互补、零重叠的主文档**（1 篇总览 + 1 篇理论深度 + 1 篇实战指南 + 1 篇对照实录），同时作为对外技术社区 4 篇连载的母本：

| 序号   | 角色                       | 中文文档路径（`apps/docs/`）       | 英文镜像路径（`apps/docs/en/`）       | `docType` | 优先级           |
| :----- | :------------------------- | :--------------------------------- | :------------------------------------ | :-------- | :--------------- |
| **P1** | 下游实战指南（补核心断点） | `how-to/ai-coding-workflow.md`     | `en/how-to/ai-coding-workflow.md`     | `how-to`  | **最高（先落）** |
| **P2** | 核心理念总览（立顶层骨架） | `concepts/ai-coding-paradigm.md`   | `en/concepts/ai-coding-paradigm.md`   | `concept` | **高**           |
| **P3** | 理论深度篇（焊死三层绑定） | `concepts/model-to-api-binding.md` | `en/concepts/model-to-api-binding.md` | `concept` | **中**           |
| **P4** | 对照实录篇（用证据服人）   | `guide/ai-coding-walkthrough.md`   | `en/guide/ai-coding-walkthrough.md`   | `guide`   | **中**           |

> 排序理由：先落 **P1** 立即打通“上游建模 → 下游 AI Coding”的实用断点；再落 **P2** 立住整套文档的顶层认知框架；随后用 **P3** 补齐 DDD/架构师关心的理论闭环；最后用 **P4** 的真实对照实验收口。

## 4. 逐篇写作规格书（Writing Spec）

### 篇 1（P1）：《用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收》

- **目标文件**：`apps/docs/how-to/ai-coding-workflow.md` & `apps/docs/en/how-to/ai-coding-workflow.md`
- **目标读者**：已导出 `.evidence/` 产物，准备用 Claude Code、Cursor、Codex 等编码助手落地后端服务的工程师。
- **Frontmatter 规范**（需通过 `pnpm docs:check`）：
  ```yaml
  ---
  title: 用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收
  description: 说明如何将 .evidence 产物作为下游 Agent First Workspace，按拓扑与契约切片划分任务上下文，并以黑盒 HTTP 考卷驱动增量实现。
  docType: how-to
  nxProjects:
    - cli
    - evidence-acceptance
    - evidence-delivery-pipeline
  nxTargets:
    - cli:build
    - evidence-acceptance:test
  covers:
    - libs/evidence-delivery-pipeline/src/workspaceIndex.ts
    - apps/cli/src/commands/export.ts
    - apps/cli/src/commands/test.ts
  ---
  ```
- **核心论点**：AI Coding 的本质是**划分最小任务上下文（Guides）+ 提供不可篡改的计算型验收条件（Sensors）**。
- **章节大纲**（对齐最新代码产物布局）：
  1. **把 `.evidence/` 当作下游的 Agent First Workspace**：
     - `evidence export` 自动生成的渐进式入口：`.evidence/INDEX.md` + 根目录 `AGENTS.md`（及已有 `CLAUDE.md`）中的 `<!-- EVIDENCE:START --> ... <!-- EVIDENCE:END -->` 受管区块（可用 `--no-agents-md` 关闭）。
     - 4 类按需读取工件（`.evidence/delivery/release/openapi.json` + `topology.json`、`.evidence/acceptance/index/manifest.json` → 单个 `index/slices/<sliceKey>.json` → `refs`、`.evidence/model/` + `.evidence/stories/`、`.evidence/acceptance/index/triage.json`）与绝对红线（禁止递归扫描 `.evidence/`、禁止预加载 `evidence-acceptance.json` 或 `.evidence/cache/`、禁止手改 `.evidence/delivery/` 与 `.evidence/acceptance/`）。
  2. **外层循环（PDCA）：如何拆解任务上下文与交付顺序**：
     - 反模式：把整份大 OpenAPI、全量 `slices/` 或长篇 PRD 一次倾倒给 AI（引发上下文倾倒与注意力漂移）。
     - 正解：结合 `release/topology.json`（`pre_contract` → `contract` → `domain` 异步缝隙与变化点）与 `index/manifest.json` 中的 `slices[]` 拓扑（`dependsOn` 依赖边与 `$C \cup D$` 增量变更范围，`slices[].digest` + `evidence diff`）拆分为按依赖递进的可独立验证切片。
  3. **内层循环（Steering Loop）：前馈切片 + 计算型黑盒反馈**：
     - **Guides（前馈）**：渐进式信息披露 + 示例驱动（仅喂当前切片卡 `index/slices/<sliceKey>.json` 及其 `refs` 指向的 `paths/*.json`、`components/schemas/*.json`、`components/examples/*.json`、原始 `rules/*.json`、`runtime.forbiddenFields`、HAL `navigation.outgoingLinks` 与 `contract.pipelineOrder` 6 步管道秩序）。
     - **Sensors（反馈）**：
       - 快速单切片校准：运行切片卡自带的 `bruno.prefixCommand` 与 `bruno.inPlaceDerived[].command`，失败时查 `index/triage.json` 定位 6 类高频问题；或在桌面端切入 **工程视角（`Shift+D`）**，在右侧「链式联调」面板切换「内置 Stub / 真实后端（支持 `stubMap`）」并按需重置会话，对下游节点执行 **「▶ 运行至此」**（`Cmd/Ctrl+Enter`）并在「正向联调 / 负向用例 / 契约」三标签页原位排查。
       - 完整协议校准：使用 `evidence test`（默认回退读取 `acceptance.targetHost`，支持 `--target <url>`、`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` / `--auth-profiles`、`--tier` / `--rule` / `--bail` / `--no-bail` / `--scope` / `--stub-map`），覆盖 Bruno 无法单独验证的 `nativeOnlyChecks`（`idempotency.replay`、`idempotency.conflict`、`cache.conditional_get`、`concurrency.singleton_race`）与 Prism Schema 漂移检查；模型变更期可开启 `evidence export --watch` 自动同步。
  4. **对症排查：用这套工作流根治的 5 个 AI Coding 坏味道**：表格对照需求模糊、前馈痴迷、虚假胜利、上下文倾倒、状态污染（跨流程账本未隔离导致意外 `409 state.conflict`）的识别信号与处理办法。
  5. **给 Coding Agent 的最小工作区指令模板**：说明 `evidence export` 已自动维护 `AGENTS.md` 受管区块，再给出可直接补充在受管区块之外的极简业务服务启动/账本重置与验证指令模板。
- **仓内实证素材**：`examples/commodity-rfp` 的 `.evidence/INDEX.md`、`AGENTS.md`、`index/manifest.json`、切片卡、`triage.json`、`evidence export` / `evidence test`（含 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`）命令、`pnpm example:commodity-rfp:server`。
- **验收标准**：所有命令行可在仓库根目录真实执行；`nxTargets` 校验通过；中英双语 Frontmatter 完全一致。

### 篇 2（P2）：《宏观确定性，微观灵活性：AI 时代的后端研发控制面》

- **目标文件**：`apps/docs/concepts/ai-coding-paradigm.md` & `apps/docs/en/concepts/ai-coding-paradigm.md`
- **目标读者**：技术负责人、架构师、关注 AI 工程范式与 Harness Engineering 的开源社区读者。
- **Frontmatter 规范**：
  ```yaml
  ---
  title: 宏观确定性，微观灵活性：AI 时代的后端研发控制面
  description: 从人机分工视角总览 Evidence：人类掌控做什么、顺序与方法论，Evidence 固化强类型边界与黑盒考卷，AI 负责微观实现。
  docType: concept
  ---
  ```
- **核心论点**：Evidence 产出的不是“怎么做（How）”，而是“做什么（What）+ 按什么顺序（Order）+ 怎么验收（Verification）”，从而把人类从低价值的“代码橡皮图章”解放为循环外的规格作者与高价值判断者。
- **章节大纲**：
  1. **为什么写代码变快，后端项目反而更容易失控**：三列核心对比表（常规 LLM 编程 vs 放手式 Agent vs 宏观确定性驱动），点出根因是宏观漂移与缺乏外部黑盒校验。
  2. **五层分工模型：人、Evidence 与 Coding Agent 各自管什么**：
     - 人类：做什么（What）、按什么顺序（Order）、用什么方法论（Methodology）。
     - Evidence：强类型 Schema 约束、确定性契约投影与外部黑盒考卷（Verification）。
     - Coding Agent / 研发：微观代码实现（How），自由选择语言、ORM 与表结构。
  3. **为什么不能只靠 Markdown 工件串联阶段**：剖析纯文本 Spec/Markdown 在跨阶段传递中的格式漂移、正则脆弱性与隐式约定痛点，对比 Evidence 的 FM v11 + CEL 强类型契约与确定性投影。
  4. **Human Gate 与反橡皮图章**：解释为什么“审批越多越失控”（橡皮图章效应），说明 Evidence 如何把人的介入前置到高价值、不可逆的业务契约层（画布选区、逐轮 `Keep/Revert`、What-If 异常裁决），落实最小干预原则。
  5. **全景阅读导航**：引导读者按角色进入 `concepts/model-to-api-binding.md`、`concepts/philosophy.md`、`how-to/ai-coding-workflow.md`、`architecture/agent-harness.md` 与 `guide/ai-coding-walkthrough.md`。
- **验收标准**：与 `concepts/philosophy.md` 零大段重复；清晰阐明“只锁 What + Order + Verification，不锁 How”；中英双语齐全。

### 篇 3（P3）：《从统一语言、领域模型到 RESTful API：用强类型单一真相源消除漂移》

- **目标文件**：`apps/docs/concepts/model-to-api-binding.md` & `apps/docs/en/concepts/model-to-api-binding.md`
- **目标读者**：熟悉 DDD / 领域建模 / RESTful API 设计、关心“模型如何真正落地不腐化”的资深后端与架构师。
- **Frontmatter 规范**：
  ```yaml
  ---
  title: 从统一语言、领域模型到 RESTful API：消除三层漂移
  description: 解释传统 DDD 中统一语言、领域模型与 API 脱节的根因，以及 Evidence 如何用仓库即规范与计算型投影将三层强绑定。
  docType: concept
  ---
  ```
- **核心论点**：传统 DDD 三层脱节本质是“隐式约定 + 信息散落”；Evidence 通过“仓库即规范 + 推断型与计算型分离”，让统一语言、履约模型与 RESTful API 同源演进。
- **章节大纲**：
  1. **为什么传统 DDD 里的统一语言、模型和 API 总在第一次迭代后分家**：从“白板结束即腐化”“数据库表反客为主（CRUD 化）”切入，对应“隐式约定”与“信息散落”两类根因。
  2. **三层强绑定的确定性映射链**：
     - **统一语言 → 履约模型**：领域故事中的角色、凭证、时段请求与时刻确认直接落盘为 FM v11 实体与 `plays_role` 关系。
     - **履约模型 → RESTful API**：不可变 CR 凭证投影为显式创建/查询资源，状态流转投影为 HAL 超媒体链接而非通用 `PATCH /status`，CEL 派生与能力输出自动剥离出请求体并生成只读出参与 `422/409` 负向用例。
  3. **关键工程分水岭：推断型与计算型分离**：
     - 上游澄清（自然语言 → 履约模型）：**推断型**，借助 AI 语义理解与人类审阅收敛歧义。
     - 下游投影与门禁（模型 → OpenAPI 3.1 + 黑盒考卷）：**100% 计算型**，确定性代码转换、零幻觉、由 `evidence export --verify` 与 `oasdiff` 守门。
  4. **仓库即规范（Repository as Spec）**：所有模型、故事、契约与验收同仓 Git 版本化，PR 评审直接审业务事实变更而非口头转述。
- **仓内实证素材**：结合 `examples/performance-agreement`（KPI 约定 → 凭证 → 跨期引用核算 + HTTP 409 锁账拦截）与 `docs/api-projection-v6.md` / `architecture/api-projection.md` 的投影规则。
- **验收标准**：概念映射准确无误，与 `architecture/api-projection.md`（偏底层实现细节）形成“原理认知 vs 代码架构”清晰分层。

### 篇 4（P4）：《从踩坑坏味道到跑绿后端：用 Evidence + AI Coding 完整交付一个服务》

- **目标文件**：`apps/docs/guide/ai-coding-walkthrough.md` & `apps/docs/en/guide/ai-coding-walkthrough.md`
- **目标读者**：想亲眼看到“为什么 Evidence 比直接写 Spec 喂给 AI 更好”的实践者。
- **Frontmatter 规范**：
  ```yaml
  ---
  title: 端到端实录：用 Evidence + AI Coding 交付可验证后端
  description: 通过同一业务场景的对照组与实验组实录，演示如何用上下文切片与黑盒 HTTP 验收驱动 Coding Agent 跑绿完整后端。
  docType: guide
  nxProjects:
    - cli
    - evidence-acceptance
  nxTargets:
    - cli:build
    - evidence-acceptance:test
  covers:
    - examples/commodity-rfp/.evidence/model/model.json
    - examples/commodity-rfp/reference-server/server.spec.mjs
  ---
  ```
- **核心论点**：用同一业务需求做“裸 Spec 对照组 vs Evidence Harness 实验组”实录，让读者直观看到外部黑盒考卷如何拦截 AI 常见漏洞并触发自我纠正。
- **章节大纲**：
  1. **实验标的与环境准备**：选用 `examples/commodity-rfp`（商品询价与订单签约：2 个上下文、19 条路由、10 个端点切片、93 条原生验收流 / 368 步、72 条 Bruno 用例；双入口 + `15,000` 分 / `4,500` 分 CEL 总额派生 + HTTP `422` `input.forbiddenField` 拒收越权覆盖）。
  2. **对照组（裸自然语言 Spec + AI Coding）典型翻车复盘**：
     - 踩坑 1（需求模糊）：报价签约与直接签约的字段约束不一致；
     - 踩坑 2（前馈痴迷）：AI 把总价字段留在请求体里，信任了客户端入参；
     - 踩坑 3（虚假胜利）：AI 自己写单测并自判全部通过，掩盖了越权覆盖、HAL 链接与角色校验顺序缺陷。
  3. **实验组（Evidence 工作区 + 增量 AI Coding）四步实录**：
     - Step 1：核对基线与渐进式导航入口（`evidence check` / `evidence story` / `evidence export --verify`，读取 `.evidence/INDEX.md` 与 `index/manifest.json`）。
     - Step 2：按切片依赖拓扑下发上下文（`openRfpInquiry` → `proposeProposalQuotation` → `sign-from-proposal.quotationContractCommodityOrder` → `signContractCommodityOrder` 及下游收款/交货/开票切片），加载测试主体环境变量 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`。
     - Step 3：真实还原一次红灯拦截——运行 `--rule input.forbidden_field`（或切片 `inPlaceDerived` 命令）触发 `422` 失败断言，结合 `index/triage.json`（`forbidden-field-accepted`）与 `contract.pipelineOrder` 将原始 HTTP 失败报告直接反馈给 Coding Agent，观察其自主完成 Steering 修复；也可在桌面端工程视角（`Shift+D`）执行「运行至此」并在「负向用例」页签复核。
     - Step 4：全量跑绿与契约防漂移复核（`pnpm example:commodity-rfp:accept` 验证 93 条验收流 / 368 步与 0 漂移 + `evidence export --verify` + `evidence diff`）。
  4. **复盘指标对比**：对比两组的人类介入次数（代码级反复纠偏 vs 模型级一次性确认）与需求一致性保障。
- **验收标准**：全部命令与断言数值（`93` 流、`368` 步、`15,000` 分、`4,500` 分、HTTP `422` `input.forbiddenField`）与 `examples/commodity-rfp` 实测输出严格一致。

## 5. 写作风格、去人机味规范与双轨发布策略

### 5.1 双轨发布策略：官方文档站 vs 对外社区连载

同一套内容内核按“一鱼两吃”双轨发布。**两条轨道均严格遵守内容独立性红线：正文内部不出现任何外部文章、课程、书名或第三方仓库的来源信息**，仅在叙事节奏与读者视角上做区分：

| 维度             | 轨道 A：`apps/docs/` 官方文档站（中英双语）                                      | 轨道 B：对外技术专栏 / 公众号 / 掘金 / 博客                                                       |
| :--------------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| **语言风格**     | 克制、结构化、以通用工程术语与可运行命令为主，直接服务正在使用 Evidence 的开发者 | 叙事感更强，用真实研发困境与案例对比展开论证，面向更广泛的后端架构师与 AI 工程实践者              |
| **开篇方式**     | 直奔结论、对比表与操作步骤                                                       | 痛点钩子开篇（如“为什么 AI 写代码快了 10 倍，人却沦为了最累的橡皮图章？”）                        |
| **推荐发布顺序** | P1 → P2 → P3 → P4（优先补齐工具链断点）                                          | P2（总览宣言引流）→ P3（建模与 API 绑定破圈）→ P1（AI Coding 工作流收藏）→ P4（对照实录转化试用） |

### 5.2 风格模板选型（按文章类型固定风格锚点）

每篇成稿（及后续润色）须从以下三类模板中选定 1 类作为风格锚点，保持整篇口吻一致：

| 风格模板              | 适用文章                             | 风格基准与特征                                                                                                                                                                    |
| :-------------------- | :----------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **工程随笔 / 专栏体** | P2 总览篇、P3 理论篇、对外长文       | 参考 Martin Fowler 架构随笔或经典技术专栏的讲法（仅学文风与节奏，不引来源）：先讲极具体的日常业务场景，用连贯自然段层层推演，善用“说白了”“这里有个坑”“你可能会问”，克制列表与表格 |
| **克制型工程博客**    | `apps/docs/` 官方文档站、P1 实战指南 | 参考 Anthropic / Stripe / Linear 工程博客及仓内 `apps/docs/concepts/philosophy.md` 开头与 `comparisons.md`：冷静克制、重真实命令与 JSON/HTTP 证据、敢于明确“不做什么”与适用边界   |
| **Debug 复盘体**      | P4 端到端实录篇                      | 参考一线工程师的线上故障复盘/踩坑实录口吻：摒弃“对照组 vs 实验组”论文腔，按时间线还原真实翻车现场（如手改总价字段返回 `200`）与一步步定位修复的过程                               |

### 5.3 去人机味 5 条硬规则与禁用词清单

所有正文起草与润色必须通过以下 5 条硬性约束：

1. **前 200 字禁用抽象词**：每篇文章或大节开头必须先给具体现场——真实业务对话、具体 `curl` 报错、JSON 片段或常见编码翻车瞬间，读者有体感后再引出概念。
2. **禁用词黑名单清零**：定稿前全局检索并替换为具体动词或大白话，严禁堆砌以下 AI 高频黑话：
   - **严格禁用**：`赋能`、`抓手`、`升维`、`代差`、`焊死`、`根治`、`全方位`、`范式跃迁`、`综上所述`、`总而言之`、`不可估量`、`闭环`（确需表达工程闭环时改用具体动作，如“从导出契约到跑通验收”）。
3. **控制对称句式与列表密度**：
   - “不是 A，而是 B”“一方面……另一方面……”全篇最多各出现 1 次；
   - 禁止全篇铺满 `**四字加粗词**：一段解释` 的工整列表，能用两段自然衔接的散文讲清的因果关系，不强行拆成 bullet list。
4. **每篇必须写清“边界与代价”**：主动交代什么场景不适合用这套做法（如简单 CRUD 或纯技术 SDK）、引入后会多出哪些前期建模成本，避免四平八稳的“万能推销腔”。
5. **用 1 篇真实范文做 Few-shot 风格锚定**：使用 AI 辅助起草或改稿时，不要只写“不要有人机味”，而是贴入 300～500 字目标风格样文（如 `philosophy.md` 开头或作者本人历史文章），显式要求对齐其句长分布、段落呼吸感与口语比例，完稿后再按前 4 条做一轮精修。

**改写对照示例**：

- ❌ AI 味：“Evidence 通过仓库即规范与计算型投影，焊死了统一语言、领域模型与 RESTful API 的三层绑定，根治了传统 DDD 的信息散落与隐式约定。”
- ✅ 真人味：“做过 DDD 的团队基本都遇到过这个尴尬：白板上画得头头是道，一到写代码，接口还是围绕数据库表长成了 CRUD。需求改两轮之后，文档、模型和接口各玩各的，谁也不信谁。我们只想解决一个很朴素的问题：能不能让业务讨论定下来的那份模型，直接变成接口定义和验收用例，不给人手工抄两遍的机会？”

## 6. VitePress 集成与 `docs:check` 门禁规范

### 6.1 侧边栏与导航修改点（`apps/docs/.vitepress/config.mts`）

- **`concepts`（核心概念 / Core Concepts）**：
  - 将 `ai-coding-paradigm` 放在第一条作为理念总览；
  - 将 `model-to-api-binding` 放在 `fulfillment-101` 与 `philosophy` 之间（形成“总览 → 领域故事与履约建模 → 统一语言到 API 绑定 → 画布哲学 → 三道关卡 → 方案对比”的递进阅读顺序）；
  - 将顶部 `nav` 的“核心概念 / Concepts”默认入口指向 `/concepts/ai-coding-paradigm`（英文 `/en/concepts/ai-coding-paradigm`）。
- **`how-to`（任务指南 / How-To Guides）**：
  - 将 `ai-coding-workflow` 放在 `story-and-whatif` 之后、`ci-gates` 之前（完整衔接“建模 → 故事推演 → 下游 AI Coding → CI 门禁”的工作流顺序）。
- **`guide`（入门教程 / Tutorials）**：
  - 将 `ai-coding-walkthrough` 放在 `first-model` 之后、`examples` 之前。

### 6.2 `README.md` / `README.en.md` 与整体开源文档同步

- 在 `README.md` / `README.en.md`：
  - 在“为什么选择 Evidence？”下方增加引导链接，指向 `concepts/ai-coding-paradigm`（总览）与 `how-to/ai-coding-workflow`（下游 AI Coding 实战）；
  - 在文档导航表格的“入门教程”“核心概念”和“实践指南”行同步补入新增 4 篇页面的中英链接；
  - 同步最新代码实践：补充 `.evidence/INDEX.md`、`AGENTS.md` 受管区块、`index/slices/*.json`、`evidence export --watch`、HAL-only 契约、桌面端工程视角原位联调（`Shift+D`），并将 `commodity-rfp` HTTP 黑盒验收示例更新为携带 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 的可运行命令。
- 同步修复开源文档站中与最新代码存在漂移的页面（`apps/docs/index.md`、`apps/docs/en/index.md`、`apps/docs/reference/cli.md`、`apps/docs/en/reference/cli.md`、`apps/docs/guide/quickstart.md`、`apps/docs/en/guide/quickstart.md`、`apps/docs/guide/first-model.md`、`apps/docs/en/guide/first-model.md`、`apps/docs/reference/desktop-shortcuts.md`、`apps/docs/en/reference/desktop-shortcuts.md`、`apps/docs/how-to/ci-gates.md`、`apps/docs/en/how-to/ci-gates.md`、`apps/docs/how-to/troubleshooting.md`、`apps/docs/en/how-to/troubleshooting.md`），涵盖 `@jayclock/evidence-cli` npm 分发说明、`--auth-profiles`/`--bail`/`acceptance.targetHost` 参数、13 项 `negativeDerivationRules` 与 4 档 `acceptanceTiers`、以及 `Shift+D` 右侧链式联调面板说明。

### 6.3 合并前强制验证清单

每完成一篇文档（中英双语 + 侧边栏注册），必须执行并通过以下仓库门禁：

```sh
pnpm docs:check
pnpm docs:test
pnpm docs:build
```

检查要点（对应 `tools/docs/check-docs-drift.mjs` 六项规则 + 内容规范）：

1. 新增 `.md` 全部位于 `apps/docs/`（规划文档保留在 `docs/internal/`）。
2. YAML Frontmatter 包含必填 `title`、`description`、`docType`，且 `how-to`/`guide` 声明真实存活的 `nxTargets`（或 `how-to` 显式标注 `targetsExempt: true`）。
3. `zh` 与 `en` 镜像文件成对存在，且 `docType`/`nxProjects`/`nxTargets`/`covers`/`targetsExempt` 完全一致。
4. `apps/docs/.vitepress/config.mts` 的 `root` 与 `en` 侧边栏均已注册，无孤儿页面。
5. 所有围栏代码块中的 `nx` 命令均指向真实存在的项目与 target。
6. **无来源残留校验**：最终发布的正文（文档站与对外长文）中不包含任何外部课程、书名、文章或参考仓库的来源信息。
7. **去人机味与风格审校**：对照第 5.3 节 5 条硬规则逐项核对（前 200 字有具体现场、禁用词黑名单清零、无密集对称句式与四字加粗列表、明确写出边界与代价）。

## 7. 分阶段实施排期与交付物清单

| 阶段                                  | 核心交付物                                                              | 关联改动文件                                                                                                                                                    | 状态                                 | 阶段完成标志（DoD）                                                                                           |
| :------------------------------------ | :---------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Phase 1：打通下游断点**             | 落地 **P1**《用 Evidence 驱动 AI Coding》中英双语版                     | `apps/docs/how-to/ai-coding-workflow.md`<br>`apps/docs/en/how-to/ai-coding-workflow.md`<br>`apps/docs/.vitepress/config.mts`                                    | 已落地                               | `pnpm docs:check && pnpm docs:build` 全绿；文中指令模板与 `commodity-rfp` 命令实测可用                        |
| **Phase 2：立住理念总览**             | 落地 **P2**《宏观确定性，微观灵活性》中英双语版 + README 导流           | `apps/docs/concepts/ai-coding-paradigm.md`<br>`apps/docs/en/concepts/ai-coding-paradigm.md`<br>`apps/docs/.vitepress/config.mts`<br>`README.md`、`README.en.md` | 已落地                               | `pnpm docs:check && pnpm docs:build` 全绿；与 `philosophy.md` 无大段重复                                      |
| **Phase 3：补齐理论深度**             | 落地 **P3**《统一语言、领域模型到 RESTful API 绑定》中英双语版          | `apps/docs/concepts/model-to-api-binding.md`<br>`apps/docs/en/concepts/model-to-api-binding.md`<br>`apps/docs/.vitepress/config.mts`                            | 已落地                               | `pnpm docs:check && pnpm docs:build` 全绿；与 `architecture/api-projection.md` 边界清晰                       |
| **Phase 4：端到端实录与开源文档同步** | 落地 **P4**《端到端对照实录》中英双语版；同步全仓开源文档与最新代码实践 | `apps/docs/guide/ai-coding-walkthrough.md`<br>`apps/docs/en/guide/ai-coding-walkthrough.md`<br>`apps/docs/.vitepress/config.mts` 及开源文档同步页               | 已落地（对外连载稿按需从本系列派生） | 实录命令与 `examples/commodity-rfp` 输出逐项对齐；`pnpm docs:check && pnpm docs:test && pnpm docs:build` 全绿 |
