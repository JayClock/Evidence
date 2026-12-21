---
title: 用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收
description: 说明如何将 .evidence 产物作为下游工程工作区，按拓扑与契约切片划分任务上下文，并以黑盒 HTTP 考卷驱动增量实现。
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

# 用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收

把 2,000 行 OpenAPI 规格和整本需求文档一次丢进编码助手的对话框，结果往往很眼熟：前两个接口写得不错，做到第五个端点时就开始漏掉越权校验，甚至把服务端算出来的 `total_amount_minor` 原封不动收进请求体里。跑测试时如果再让同一个助手自写单测，往往全绿通过，等到上线联调才发现角色校验顺序错了，或者返回体里少了 HAL `_links`。

问题不在模型“不够聪明”，而在一次性喂给了过载的上下文，又缺少独立于实现代码的外部考卷。`evidence export` 导出的 `.evidence/` 目录把这两件事拆开解决：用切片索引做渐进式按需读取，用独立于业务代码的 HTTP 黑盒套件做真实验收。

**从业务变更追到验收。** 先看[接入云桥代付](../guide/examples#payment-channel)如何让三条旅程复用原来的到账条件。新增查阅故事时，保留原有读者，明确列出拒绝方，并针对保存的模型运行 API 阶段门禁。再看[采购签约的工程视角](./ci-gates#http-acceptance)，核对真实服务返回的 `201` 与 `422`。API 门禁检查契约，HTTP 验收还要实际发出请求并核对响应。

## 1. 把 `.evidence/` 当作下游的按需索引工作区

运行 `evidence export` 时，CLI 会在业务仓库自动生成渐进式入口：`.evidence/INDEX.md`，并在根目录 `AGENTS.md`（以及已经存在的 `CLAUDE.md`）中维护一段 `<!-- EVIDENCE:START --> ... <!-- EVIDENCE:END -->` 受管区块（如不需要同步根指令文件，可加 `--no-agents-md` 或在 `.evidence/config.json` 设置 `delivery.agentsMd: false`）。

让编码助手按下面这张“先索引、再切片”的路线读取文件，而不是在启动时把目录全量扫进上下文：

| 当前需要做什么                           | 先读哪个文件（相对项目根目录）                                                                   | 绝对不要预加载什么                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------- |
| 看全局接口入口、异步缝隙或业务变化点     | `.evidence/delivery/release/openapi.json` 或 `release/topology.json`                             | 不相关的 `paths/*.json` 与全部 Schema   |
| 准备实现某一个端点的业务代码             | `.evidence/acceptance/index/manifest.json` → 单个 `index/slices/<sliceKey>.json` → 其中的 `refs` | 一次读完 `index/slices/` 下的所有切片卡 |
| 评估一次模型变更的增量影响（$C \cup D$） | 对比 `slices[].digest` 并沿反向 `dependsOn` 找下游；兼容变更运行 `evidence diff`                 | 每次改一点就跑整套全量 Bruno            |
| 排查失败的 HTTP 断言                     | `.evidence/acceptance/index/triage.json`                                                         | 靠猜状态码和错误码含义                  |
| 核对原始业务规则或故事步骤               | `.evidence/model/` 与 `.evidence/stories/`                                                       | `.evidence/cache/`                      |

同时守住三条目录红线：

1. **禁止启动时全量扫目录**：不要在对话开始时递归读取 `.evidence/`，也不要让编码助手直接加载体积庞大的 `.evidence/acceptance/evidence-acceptance.json` 或 `.evidence/cache/`。
2. **禁止手改导出产物**：`.evidence/delivery/` 与 `.evidence/acceptance/` 均附带 `.evidence/acceptance/evidence-output-digests.json` 摘要保护。所有规则调整必须回到 `.evidence/model/` 修改后重新 `evidence export`（或在开发期开启 `evidence export --watch` 自动同步）；一旦存在外部手改，自动同步会主动保护并拒绝覆盖。
3. **以契约和真实 HTTP 结果为准**：当历史文档、注释和导出契约冲突时，以 `release/openapi.json`、`index/slices/*.json` 和实际跑出的验收结果为准。

## 2. 拆解任务上下文：按拓扑与切片递进交付

给编码助手下发实现任务时，先确定**开发顺序**与**单次任务的边界**，不要一次要求“把整个订单系统写完”。

1. **先用 `release/topology.json` 划清服务边界**：文件中区分了 `pre_contract`（如询价、报价等合同前高并发环节）、`contract`（核心履约合同账本）以及跨边界的连接与异步缝隙（`asyncSeams`）和变化点（`variationPoints`）。合同前与合同上下文之间只做单向触发，不要在实现签约接口时顺手去回写渠道草稿状态。
2. **再按 `index/manifest.json` 的 `slices[]` 拓扑逐片下发**：以 `examples/commodity-rfp` 为例，19 条路由被收口为 10 张切片卡。无前置依赖的入口切片（`dependsOn: []`，如 `openRfpInquiry`、`signContractCommodityOrder`）最先实现；依赖下游（如 `proposeProposalQuotation` 依赖 `openRfpInquiry`，`requestRequestInvoice` 同时依赖 `confirmConfirmationDelivery` 与 `confirmConfirmationPayment`）等上游跑绿后再接棒。
3. **模型迭代时只重做增量范围**：业务需求变更后重新导出，比较新旧 `slices[].digest` 找出发生变化的切片 $C$，再沿 `dependsOn` 反向追出受影响的下游切片 $D$，只把 $C \cup D$ 对应的任务卡交回编码助手，并用 `evidence diff` 核对接口兼容性。

## 3. 单切片实现循环：切片卡输入 + 计算型黑盒反馈

选定一张切片后，每个编码回合按“前馈给切片卡 → 写代码 → 跑黑盒反馈 → 依据失败报告修改”推进。

### 前馈输入：一张切片卡就够了

在重新导出的 `commodity-rfp` 工作区中，打开 `.evidence/acceptance/index/slices/signContractCommodityOrder.json`，再根据其 `refs` 定位实现 `POST /commodity-orders` 所需的资料。

- **接口与 Schema**：`refs.post.operation` 指向 `openapi.json#/paths/~1commodity-orders/post`，`refs.get.operation` 定位相应的 GET。文档中包含 HAL 响应、错误体与故事样例。
- **原始业务规则**：`refs.rules`（如 `.evidence/model/rules/rule--order-total.json`），明确 `total_amount_minor` 怎么算；
- **服务端自管字段**：`runtime.forbiddenFields` 明确列出 `id`（`service-id`）、`signed_at`（`service-time`）和 `total_amount_minor`（`derived`）——这些字段绝不能放进允许客户端提交的列表；
- **超媒体导航**：`navigation.outgoingLinks` 列出响应里必须带出的 `_links`（`self`、`curies`、`ev:request-delivery`、`ev:request-invoice`、`ev:proposal`、`ev:request-payment`）；
- **全局管道秩序**：`index/manifest.json` 中的 `contract.pipelineOrder` 固定了服务端处理每个请求时的 6 步校验顺序，不可颠倒：

```text
1. route_match        → 404 (route.missing)
2. role_auth          → 401 / 403 (role.forbidden)
3. forbidden_fields   → 422 (input.forbiddenField / INVALID_INPUT)
4. schema_validation  → 422 (input.invalid / INVALID_INPUT)
5. parent_and_state   → 404 / 409 (resource.missing / state.conflict)
6. rules_and_capabilities → 409 / 422 / 502 / 503 (guard / invariant / derivation / capability.*)
```

比如第 2 步角色鉴权必须早于第 4 步请求体 Schema 校验；否则无权调用方传入缺失字段时接口会返回 `422` 而不是期望的 `403`，切片负向用例就会直接红灯。

### 黑盒反馈：先快后全的三层校验

写完当前切片的实现后，按从快到慢的顺序运行计算型验收，直接把原始失败输出贴回给编码助手：

1. **单切片 Bruno 快速校验**：每张切片卡的 `bruno` 字段自带可执行的 `prefixCommand`（先跑通当前端点及其前置链路）和 `inPlaceDerived[].command`（原地校验 `auth.forbidden_role`、`auth.unauthenticated`、`input.missing_required`、`input.forbidden_field` 等负向防守）。
   - 如果需要指向本地其他端口，在生成命令的括号内追加 `--env-var host=http://127.0.0.1:<port>`。
   - 遇到报错不要凭感觉改，先查 `.evidence/acceptance/index/triage.json` 对照 6 类高频根因（如 `forbidden-field-accepted`、`auth-after-validation`、`pre-request-missing-target`、`cross-flow-state-conflict`、`unsafe-get-cache`、`zero-requests-executed`）。
2. **桌面端链式联调（可选）**：按 `Shift+D` 切入 **工程视角**。在中央故事展开目标步骤的 **工程契约 X 光**，核对调用角色、暴露级别和字段来源，再点 **联调此步**。联调抽屉可切换 **内置 Stub** 与 **真实后端**（支持为依赖上下文配置 `stubMap`），也可重置会话。在 **正向联调** 中点 **运行至此**（或按 `Cmd/Ctrl+Enter`），重放前置步骤并核对响应、契约漂移和捕获变量。**负向用例** 可单独复测防守用例；点 **查看中央契约 ↗** 返回同一步骤的契约。
3. **完整协议校准（`evidence test`）**：Bruno 擅长单请求与快速调试，但跨请求的协议级检查只能由原生的 `evidence test`（Playwright API Testing）完成——即 `index/manifest.json` 中标记的 `nativeOnlyChecks`：
   - `idempotency.replay` 与 `idempotency.conflict`（相同幂等键重放 vs 换载荷冲突）
   - `cache.conditional_get`（`ETag` 与 `If-None-Match` `304` 条件缓存）
   - `concurrency.singleton_race`（并发创建单例资源时的原子互斥）
   - 外加 Prism 驱动的全量响应状态码、媒体类型（`application/hal+json`）、响应头与 JSON Schema 漂移检查。

本地运行完整校验时，按工作区 `delivery.auth` 模式准备测试主体凭证（避免把密钥写进模型或命令行字面量）：

```sh
# 通过环境变量或 --auth-profiles /path/to/local.json 提供主体凭证
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES='{"primary":{"<role-id>":{"actor":"buyer-1"}},"foreign":{"<role-id>":{"actor":"buyer-2"}}}'

# 先跑主流程与单条防守规则，确认后再跑全量
evidence test --workspace "$MODEL_DIR" --target http://127.0.0.1:8080 --tier smoke --tier happy
evidence test --workspace "$MODEL_DIR" --target http://127.0.0.1:8080 --rule input.forbidden_field
evidence test --workspace "$MODEL_DIR" --target http://127.0.0.1:8080 --verbose
```

如果要按上下游分服务联调，使用 `--scope <contextId>` 配合 `--stub-map ./stubs.json` 隔离外部上下文依赖；接入 GitHub Actions 门禁与 `oasdiff` 兼容检查请参阅 [接入 CI 契约与双门禁 HTTP 验收](./ci-gates)。

## 4. 对症排查：这套工作流能拦住哪些常见 AI 编码翻车

| 常见现象                                                | 背后的原因                                                  | 在 Evidence 工作区里的处理办法                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **两条类似流程的必填或派生规则写岔了**                  | 靠自然语言描述需求，AI 对“经报价签约”和“直接签约”理解不一致 | 打开两张不同切片卡的 `refs.post.operation` 与 `runtime.forbiddenFields`，核对各自路径的独立 Schema       |
| **代码自己写了实现，又自己写单测自判通过**              | 考卷和答卷都由同一个生成会话产出，测试迁就了实现            | 禁止让编码助手通过改写验收文件来凑绿；所有交付以 `evidence test` 与 `export --verify` 的原生运行结果为准 |
| **前端传什么字段后端就存什么字段**                      | 只在提示词里嘱咐“注意安全”，请求体依然放行额外属性          | 运行 `--rule input.forbidden_field`；未返回 `422 input.forbiddenField` 就直接阻断                        |
| **对话越长，AI 越容易漏掉早期约束**                     | 一开始塞进整个 `openapi.json` 和全部 `slices/`              | 新建会话只按 `.evidence/INDEX.md` 喂当前 1 张切片卡，完成后通过 `evidence test` 回归历史切片             |
| **单跑正常，连续跑多条故事就莫名 `409 state.conflict`** | 多个流程共用了前置单据或单例槽位，测试账本没有隔离          | 每条独立故事流程（或不同负向用例）执行前重置测试账本并重载领域种子（`domainSeeds`）                      |

## 5. 给编码助手的最小工作区指令模板

如果工作区执行过 `evidence export`，根目录 `AGENTS.md`（以及已有 `CLAUDE.md`）中已经自动写入了受管区块，告诉助手如何按 `.evidence/INDEX.md` 按需导航。

你只需要在受管区块**之外**补充几行与你当前技术栈相关的启动、重置与验收命令，例如：

```markdown
## Local Service & Verification

- Tech stack: TypeScript + Fastify + PostgreSQL (implement internals freely; do not alter `.evidence/`).
- Start test server: `pnpm dev:server` (listens on `http://127.0.0.1:8080`).
- Reset test ledger between independent flows: `POST /__test/reset` or `pnpm db:reset:test`.
- Before finishing a slice, run its `bruno.prefixCommand` and `bruno.inPlaceDerived` checks from `.evidence/acceptance/index/slices/<sliceKey>.json`.
- Before opening a PR, run `evidence test --target http://127.0.0.1:8080 --verbose` with `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` loaded.
```

## 边界与代价

这套工作流并不是零成本的。如果业务本身只是标准单表 CRUD、内部工具脚本或没有多方权责和状态约束的纯技术 SDK，预先建履约模型、配 CEL 规则并维护一份跨步骤故事集，投入产出比并不划算。

但只要系统涉及多方签约、资金/履约凭证引用、服务端强制核算或易被篡改的状态流转，把前期大约 15% 的精力花在确定边界和考卷上，下游无论是人类团队还是 AI 编码助手，都可以放心在内部自由选择语言、框架与数据库结构，不必再靠漫长的口头对齐和人工逐行兜底。

想先在本机跑完整闭环，可以用[案例工作流](/guide/examples)：公开材料渐进起草 → 比较订单契约与受影响切片 → 用托运替身独立验收运费结算。

## 延伸阅读

- [宏观确定性，微观灵活性：AI 时代的后端研发控制面](/concepts/ai-coding-paradigm) — 理解人、Evidence 与编码助手的三方分工。
- [三道独立关卡](/concepts/three-gates) — 弄清静态检查、故事推演和运行时 HTTP 验收各自的职责边界。
- [端到端实录：用 Evidence + AI Coding 交付可验证后端](/guide/ai-coding-walkthrough) — 用真实 `examples/commodity-rfp` 案例看一次从红灯拦截到全量跑绿的完整过程。
