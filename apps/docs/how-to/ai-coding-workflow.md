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

## 1. 定位一项能力，按需读一张卡

运行 `evidence export` 后，从 `.evidence/INDEX.md` 进入 `tasks.md`。客户端开发者按任务链接查 `interactions.md` 和能力卡，服务端开发者按同一张卡查规则和 HTTP 义务，验证人员按调用实例核对 HTTP 义务和运行报告。编码助手可直接从 `plan.json` 查任务。保留 `AGENTS.md` 的受管区块与 Scalar 的同目录资源，从 `.evidence/delivery/docs/index.html` 离线浏览自包含 OpenAPI。

以下文件由完整导出或 `--tests` 生成，路径相对于 `.evidence/`。单独使用 `--openapi` 时跳过这些文件。

| 文件                                      | 用途                                                 |
| ----------------------------------------- | ---------------------------------------------------- |
| `delivery/implementation/plan.json`       | `ImplementationPlan`，包含任务、实现批次和场景前置。 |
| `delivery/implementation/tasks.md`        | 按批次与职责领取任务，跳转到对应卡片和交互。         |
| `delivery/implementation/interactions.md` | 按能力与调用实例查阅输入、动作、结果和恢复条件。     |
| `acceptance/evidence-acceptance.json`     | 按流程和调用实例查 HTTP 步骤、断言与执行策略。       |
| `acceptance/bruno-tool-binding.json`      | 查已映射的请求、复测命令和未覆盖的义务。             |

`.evidence/delivery/implementation/manifest.json` 在 `data.slices` 中索引能力卡，`data.products` 记录交付物的相对路径、解析基准和字节摘要。用 `sliceKey`、操作 ID 或方法与路径定位卡片，`file` 相对于实现目录。卡片内嵌 `data.interactions`，包含所有视角共用的交互规格。共用的请求、错误与 HAL 约定见 `protocol.json`，种子与查阅要求见 `domain-resources.json`，排查入口见 `triage.json`。

在已导出的 `commodity-rfp` 工作区根目录，用操作 ID 定位签约卡，再用 `jq` 读取两个签约用例：

```sh
implementation=.evidence/delivery/implementation
card=$(jq -er '.data.slices[] | select(any(.operations[]; .operationId == "signContractCommodityOrder")) | .file' "$implementation/manifest.json")
jq '.data.cases[] | select(.flowId == "direct-order" or .flowId == "order-from-quotation")' "$implementation/$card"
```

同一卡包含直接签约（`POST /commodity-orders`）和报价后签约（`POST /inquiries/{inquiryId}/quotation/commodity-orders`）。查看 `data.operations` 中的 `activatedByStories`，确认每个操作由哪些故事激活，再用 `contract.fields` 与 `contract.forbiddenFields` 核对客户端和服务端的字段责任。按操作的 `pointer` 在 `openapi.json` 中定位契约。卡片中的故事激活和角色来自模型；客户端按当前表示返回的 HAL 关系提供动作，并处理服务端的权限与状态错误。

## 2. 分清调用实例与前置条件

用 `flowId` 和 `occurrenceId` 一起匹配 `data.cases`。直接签约无需报价，提交货号、数量 3 和单价 1,500 分。报价后签约跟随报价详情的 `ev:sign-commodity-order` 链接，提交 `{"sku":"cotton-01","quantity":12,"unit_price_minor":1250}`。服务端分别核算 `total_amount_minor`，返回含 `Location` 的 `201`，再通过各自绑定的详情 GET 核对结果。两条路径的期望总额分别为 4,500 分和 15,000 分。

先校验权限，再校验请求体。禁填字段反例提交 `total_amount_minor`，预期得到 `422` 与问题类型 `https://evidence.local/problems/input.forbiddenField`。用例有字段指针时核对指针，没有字段指针的 `403` 保留为操作级错误。异步场景可参考委托检测案例，从卡片和计划中找到 `202` 后的后续读取与完成条件，在约定范围内轮询该读取。

从 `plan.json` 的 `data.batches` 查看研发先后，从任务的 `scenarioPrerequisites` 查看某次执行需要的账本和前置。卡片的 `dependsOn` 描述能力依赖。用 [`evidence impact`](../reference/cli#impact) 比较新旧业务摘要、依赖、任务及验证输入变化，用 `evidence diff` 另查 OpenAPI 兼容性。CLI 的 [`evidence context`](../reference/cli#context) 查询保存的模型，MCP 的 [`get_implementation_context`](../reference/mcp-tools) 和桌面交付中心在各自捕获的修订上查询同一套交互和任务。交叉核对时先对齐模型及策略摘要。`frontend` 给出前端对接任务和当前角色有权读取的结果，`backend` 给出服务任务和核算依据，`testing` 给出 HTTP 义务和业务缺口，`full` 提供完整卡及关联任务。

## 3. 交接 Bruno 并执行正式验收

单独交接一项能力时，运行 `evidence handoff <sliceKey> --out <新目录>`，将卡片、复测命令和所需文件一起交给开发者。命令只读核验发布物，不执行验收。

完整交接时，把整个 `.evidence/acceptance/` 集合和其中生成的 `README.md` 交给后端开发者，保留目录结构及 `environments/test.bru`。在项目根目录按 JSON 编码的 `[flowId, occurrenceId]` 从唯一的 `.evidence/acceptance/bruno-tool-binding.json` 的 `data.bySlice[sliceKey].prefixCommands` 复制对应命令。通过 `data.bySlice[sliceKey].negatives` 和 `bruno-tool-binding.json` 找到反例及按顺序执行的请求。生成的 README 给出角色引用、`primary` 或 `foreign` 位置及对应变量。每个必需变量添加一个 `--env-var "<名称>=$LOCAL_TEST_CREDENTIAL"`，外部主体位置使用独立的本地测试凭据。

单独执行某条流程时，将 `BRUNO_FLOW_DIR` 设为 README 与映射中对应的层级及流程目录。在已导出的工作区根目录运行：

```sh
cd .evidence/acceptance
BRUNO_TEST_HOST=http://127.0.0.1:8080
npx --yes @usebruno/cli@4.3.0 run "$BRUNO_FLOW_DIR" --env test --sandbox safe --bail --noproxy --env-var "host=$BRUNO_TEST_HOST"
```

每条独立流程开始前重置测试账本并重载种子，派生用例和重试也按此处理。运行失败时在 `bruno-tool-binding.json` 中定位失败请求的调用实例、义务 ID 与反例来源，再查 `.evidence/delivery/implementation/triage.json`。Bruno 提供可执行请求序列，并标记未覆盖义务。用原生 `evidence test` 执行正式验收，包括幂等、真实并发、有界轮询和完整响应 Schema 校验。Bruno 运行与离线查阅分别提供实际完成的检查证据。

在 Evidence 根目录运行 `pnpm examples:fetch commodity-rfp` 获取示例。[采购实录](../guide/ai-coding-walkthrough)演示如何启动 Node 参考服务、加载测试凭据和验证禁填字段。用 `pnpm example:commodity-rfp:accept` 或 `pnpm example:commodity-rfp:accept-python` 完整回放示例。测试自己的服务时，使用本地认证配置运行 `evidence test --target "$TEST_URL"`。单独运行 `evidence export --verify` 可核验已保存的发布产物，期间不会发送 HTTP 请求。

## 4. 在产品仓库编写前端测试

前端接手的是 `client` 任务。按 `operationRefs` 找到操作，再按故事和调用实例查前置条件与完成判据。服务实现和验证任务的 `obligationRefs` 只含 `{ "kind": "acceptance", "obligationId": "…" }` 形式的 HTTP 引用。验证依赖相应的服务任务和业务前置，可以独立于页面开发运行。没有可执行义务时，先查业务缺口。

以采购签约为例，在仓库根目录运行以下命令。

```sh
pnpm evidence context 'direct-order#sign' --flow direct-order --workspace examples/commodity-rfp --audience frontend
```

1. 用采购方身份读取入口，从当前 HAL 响应找 `ev:sign-commodity-order`。换成供货方或已签约的报价，检查应用如何处理没有这条动作链接的情况。服务仍需校验每次请求的权限。
2. 对照能力卡检查实际请求。只提交货号、数量和单价，由服务核算总价。用故事中的 `3 × 1,500` 和 `12 × 1,250` 分别检查直接签约和报价签约，保留后一条路径的报价前置。
3. 按产品设计测试页面跳转、格式和错误提示。例如，若产品选择在详情页显示总价，可让测试检查页面是否正确呈现 `4,500` 分。响应为 `4,500` 分而页面显示 `4,499` 分时，失败属于产品测试。服务返回 `4,499` 分时，HTTP 断言和已映射的 Bruno 检查会失败。

角色可读取某个值，并不要求页面展示该值。没有页面展示声明也不会产生业务缺口。

## 边界与代价

这套工作流并不是零成本的。如果业务本身只是标准单表 CRUD、内部工具脚本或没有多方权责和状态约束的纯技术 SDK，预先建履约模型、配 CEL 规则并维护一份跨步骤故事集，投入产出比并不划算。

这套交付适用于多方签约、凭证引用、服务端核算与受约束的状态流转。应用自行决定语言、框架、页面布局、文案、存储和部署。

想先在本机跑完整闭环，可以用[案例工作流](/guide/examples)：公开材料渐进起草 → 比较订单契约与受影响切片 → 用托运替身独立验收运费结算。

## 延伸阅读

- [宏观确定性，微观灵活性：AI 时代的后端研发控制面](/concepts/ai-coding-paradigm) — 理解人、Evidence 与编码助手的三方分工。
- [三道独立关卡](/concepts/three-gates) — 弄清静态检查、故事推演和运行时 HTTP 验收各自的职责边界。
- [端到端实录：用 Evidence + AI Coding 交付可验证后端](/guide/ai-coding-walkthrough) — 用真实 `examples/commodity-rfp` 案例看一次从红灯拦截到全量跑绿的完整过程。
