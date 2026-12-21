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

运行 `evidence export` 后，从 `.evidence/INDEX.md` 开始。与编码助手共享项目时保留 `AGENTS.md` 的受管区块。使用自包含的 `.evidence/delivery/release/openapi.json` 生成代码，保留同目录资源并打开 `.evidence/delivery/docs/index.html` 即可用 Scalar 离线查阅接口。角色入口与 HAL 迁移见 `interaction-map.json`，上下文边界与异步缝隙见 `topology.json`。

`.evidence/delivery/implementation/manifest.json` 是 `ImplementationManifest` v2。用切片键、`operations[].operationId` 或方法与路径在 `data.slices` 中定位卡片。清单也索引故事、字段与规则。`file` 相对于实现目录，模型来源相对于模型目录。共用的请求、错误与 HAL 约定见 `protocol.json`，种子和查阅要求见 `domain-resources.json`，失败排查见 `triage.json`。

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

通过 `data.batches` 和 `dependsOn` 查看前置。评估增量变更时，比较新旧清单的 `data.slices[].semanticDigest` 并分别沿反向 `dependsOn` 查找受影响切片。`verificationDigest` 记录验证输入，`toolDigests["bruno.collection"]` 记录 Bruno 绑定。另用 `evidence diff` 比较 API 兼容性。尚未发布卡片时，用 [`evidence context`](../reference/cli#context) 或 [MCP 实现上下文工具](../reference/mcp-tools) 读取已保存的模型。切换视角会改变返回的字段，`selection` 和 `verificationDigest` 保持一致。

## 3. 交接 Bruno 并执行正式验收

单独交接一项能力时，运行 `evidence handoff <sliceKey> --out <新目录>`，将卡片、复测命令和所需文件一起交给开发者。命令只读核验发布物，不执行验收。

完整交接时，把整个 `.evidence/acceptance/` 集合和其中生成的 `README.md` 交给后端开发者，保留目录结构及 `environments/test.bru`。在项目根目录按 JSON 编码的 `[flowId, occurrenceId]` 从 `bruno-tool-binding.json` 的 `data.bySlice[sliceKey].prefixCommands` 复制对应命令。通过 `data.bySlice[sliceKey].negatives` 和 `bruno-tool-binding.json` 找到反例及按顺序执行的请求。生成的 README 给出角色引用、`primary` 或 `foreign` 位置及对应变量。每个必需变量添加一个 `--env-var "<名称>=$LOCAL_TEST_CREDENTIAL"`，外部主体位置使用独立的本地测试凭据。

单独执行某条流程时，将 `BRUNO_FLOW_DIR` 设为 README 与映射中对应的层级及流程目录。在已导出的工作区根目录运行：

```sh
cd .evidence/acceptance
BRUNO_TEST_HOST=http://127.0.0.1:8080
npx --yes @usebruno/cli@4.3.0 run "$BRUNO_FLOW_DIR" --env test --sandbox safe --bail --noproxy --env-var "host=$BRUNO_TEST_HOST"
```

每条独立流程开始前重置测试账本并重载种子，派生用例和重试也按此处理。运行失败时在 `bruno-tool-binding.json` 中定位失败请求的调用实例、义务 ID 与反例来源，再查 `.evidence/delivery/implementation/triage.json`。Bruno 提供可执行请求序列，并标记未覆盖义务。用原生 `evidence test` 执行正式验收，包括幂等、真实并发、有界轮询和完整响应 Schema 校验。Bruno 运行与离线查阅分别提供实际完成的检查证据。

从 Evidence 源码运行时，[采购实录](../guide/ai-coding-walkthrough)演示如何启动 Node 参考服务、加载测试凭据和验证禁填字段。用 `pnpm example:commodity-rfp:accept` 或 `pnpm example:commodity-rfp:accept-python` 完整回放示例。测试自己的服务时，使用本地认证配置运行 `evidence test --target "$TEST_URL"`。单独运行 `evidence export --verify` 可核验已保存的发布产物，期间不会发送 HTTP 请求。

## 边界与代价

这套工作流并不是零成本的。如果业务本身只是标准单表 CRUD、内部工具脚本或没有多方权责和状态约束的纯技术 SDK，预先建履约模型、配 CEL 规则并维护一份跨步骤故事集，投入产出比并不划算。

但只要系统涉及多方签约、资金/履约凭证引用、服务端强制核算或易被篡改的状态流转，把前期大约 15% 的精力花在确定边界和考卷上，下游无论是人类团队还是 AI 编码助手，都可以放心在内部自由选择语言、框架与数据库结构，不必再靠漫长的口头对齐和人工逐行兜底。

想先在本机跑完整闭环，可以用[案例工作流](/guide/examples)：公开材料渐进起草 → 比较订单契约与受影响切片 → 用托运替身独立验收运费结算。

## 延伸阅读

- [宏观确定性，微观灵活性：AI 时代的后端研发控制面](/concepts/ai-coding-paradigm) — 理解人、Evidence 与编码助手的三方分工。
- [三道独立关卡](/concepts/three-gates) — 弄清静态检查、故事推演和运行时 HTTP 验收各自的职责边界。
- [端到端实录：用 Evidence + AI Coding 交付可验证后端](/guide/ai-coding-walkthrough) — 用真实 `examples/commodity-rfp` 案例看一次从红灯拦截到全量跑绿的完整过程。
