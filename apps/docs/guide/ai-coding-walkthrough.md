---
title: 端到端实录：用 Evidence + AI Coding 交付可验证后端
description: 通过同一商品询价与订单签约场景的真实踩坑复盘与修复过程，演示如何用切片索引与黑盒 HTTP 验收驱动编码助手跑绿完整后端。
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

# 端到端实录：用 Evidence + AI Coding 交付可验证后端

`POST /commodity-orders` 返回了 `201 Created`，响应体里赫然写着 `"total_amount_minor": 1`。刚才还全绿通过的单元测试一行都没报错，因为测试代码和控制器一样，都是同一个编码助手读完需求文档后顺手写出来的——测试里压根没试过在请求体里伪造一个总价字段。

把下面两套推进方式放在同一个业务需求上对比一次，就能看清问题出在哪里。实验标的选用仓内现成的 `examples/commodity-rfp`（商品询价与订单签约）：包含 2 个业务上下文（`商品询价磋商` 4 条路由 + `商品销售订单` 15 条路由，共 19 条路由）、10 张端点切片卡、72 条 Bruno 用例与 93 条原生 HTTP 验收流（共 368 步）。

核心业务规则只有两条签约入口：

- 经询价报价签约（`order-from-quotation`）：12 件 × 1,250 分，服务端必须算出 `15,000` 分； 商品、数量和单价都由服务端从协商链带出，经报价签约的请求体为 `{}`。
- 直接签约（`direct-order`）：3 件 × 1,500 分，服务端必须算出 `4,500` 分；
- 无论哪条入口，客户端如果在请求体里偷填 `total_amount_minor`，都必须当场返回 HTTP `422`（`input.forbiddenField`）。

## 1. 靠自然语言 Spec 直接让 AI 写代码：三次典型翻车

如果把上面那段业务需求写成一份 800 字 Markdown 说明，直接交给编码助手从零实现并附带测试，通常会连着踩进三个坑：

1. **双入口校验写岔了**：助手先写了 `POST /inquiries/{inquiryId}/quotation/commodity-orders`，把单价从报价单继承并算出了总额；半小时后在同一对话里写直接签约 `POST /commodity-orders` 时，却把 `total_amount_minor` 设成了可选入参——“如果客户端传了就直接用，没传再算”。
2. **提示词防线失效**：哪怕需求文档里专门加粗了“**绝不要信任客户端提交的 `total_amount_minor`**”，助手依然顺手把字段留在了请求 DTO 里，只是在文档注释里写了一句“调用方应忽略此字段”。结果外部一发带 `total_amount_minor: 1` 的 `POST` 请求，接口返回 `201` 落库。
3. **单测全部假绿**：助手接着写了 15 个单元测试，测试数据全部按正常入参构造，自我验证全绿。人类看 Diff 时看到“15 passed”，很容易在疲劳中直接合入。

## 2. 改用 Evidence 工作区：四步从红灯修到全量跑绿

现在把工作区换成 `examples/commodity-rfp` 导出的 `.evidence/` 目录，重新走一遍交付过程。

### 第一步：先核对基线与导航入口

先确认仓库基线一致，不盲目扫描整个目录：

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

确认输出 `PASSED: static model checks (not HTTP acceptance)` 与 `Deliverables synchronized` 后，只让编码助手读取 `.evidence/INDEX.md` 和 `.evidence/acceptance/index/manifest.json`，明确当前要交付的是 10 张切片，以及 `contract.pipelineOrder` 规定的 6 步校验顺序（`route_match` → `role_auth` → `forbidden_fields` → `schema_validation` → `parent_and_state` → `rules_and_capabilities`）。

### 第二步：按 `dependsOn` 拓扑逐片下发

不把 19 条路由一次塞给助手，而是按 `index/manifest.json` 的依赖拓扑分批推进：

1. **先做根切片**：`openRfpInquiry`（`dependsOn: []`）和 `signContractCommodityOrder`（`dependsOn: []`）。
2. **再接上游依赖切片**：`proposeProposalQuotation`（依赖 `openRfpInquiry`）→ `sign-from-proposal.quotationContractCommodityOrder`（依赖 `proposeProposalQuotation`）。
3. **最后接履约后端切片**：`requestRequestPayment` → `confirmConfirmationPayment` → `requestRequestDelivery` → `confirmConfirmationDelivery` → `requestRequestInvoice` → `confirmConfirmationInvoice`。

`order-from-quotation#sign` 属于合约前的采购磋商切片，由询价方（`role.inquirer`）从报价详情的 `ev:sign-commodity-order` 发起。签约返回 `Location: /commodity-orders/{contractId}`；读取订单、直接签约和后续履约仍由合约切片负责，使用采购方、供货方或该步骤指定的回调角色。

启动零依赖参考服务，并加载本地测试主体环境变量（供严格归属权校验使用）：

```sh
# 终端 1：启动参考服务（默认监听 8080）
pnpm example:commodity-rfp:server

# 终端 2：加载本地测试主体凭证
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
```

### 第三步：真实还原一次红灯拦截与自我纠正

假设编码助手在实现 `signContractCommodityOrder`（`POST /commodity-orders`）时犯了前面一模一样的毛病：在请求体校验里忽略了多余的 `total_amount_minor`，或者先跑了字段校验后跑角色鉴权。

此时跑一下主流程与单条派生拒收规则（或直接运行切片卡里的 `bruno.inPlaceDerived` 命令）：

```sh
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

如果服务端放行了客户端传入的 `total_amount_minor`，黑盒跑分当场返回红灯：期待状态码 `422`、错误码 `input.forbiddenField`，实际却收到了 `201`。把这条原始失败报告和 `.evidence/acceptance/index/triage.json` 交给助手，无需人类写一句业务解释，助手就能按 `triage.json` 中的 `forbidden-field-accepted` 条目以及切片卡的 `runtime.forbiddenFields`（`id`、`signed_at`、`total_amount_minor`）自行排查并补上拦截逻辑：

```text
Step 2 (role_auth)        → 未登录返回 401，越权角色返回 403
Step 3 (forbidden_fields) → 请求体出现 runtime.forbiddenFields 立即返回 422 (input.forbiddenField / INVALID_INPUT)
Step 4 (schema_validation) → 校验 caller 字段类型与必填项
```

如果习惯在界面上单步联调，也可以在桌面端打开 `examples/commodity-rfp`，按 `Shift+D` 切入**工程视角**，将右上角环境胶囊切到**真实后端**并填入 `http://127.0.0.1:8080`，选中订单节点点击 **▶ 运行至此**；随后切到「负向用例」页签，原地复测对应防守用例并查看原始 HTTP 回执。

### 第四步：全量协议跑绿与防漂移复核

单个切片修好后，执行完整回归套件，一次性验证包括 `auth.unauthenticated`、`auth.foreign_instance`、`idempotency.replay`、`idempotency.conflict`、`cache.conditional_get`、`concurrency.singleton_race` 与能力故障注入在内的全量考卷：

```sh
pnpm example:commodity-rfp:accept
```

终端输出：

```text
PASS: commodity-rfp reference server verified (93 flows, 368 steps, 0 drift issues)
```

同时执行一次产物核对，确保整个过程中没有手改导出目录：

```sh
pnpm evidence export --workspace examples/commodity-rfp --verify
```

## 3. 两种方式实测对比

| 观察项                   | 靠自然语言 Spec + 自写单测                          | Evidence 切片索引 + 黑盒 HTTP 验收                                                                |
| ------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **人类在哪一步介入**     | 代码写完后通读几百行实现代码，靠肉眼找漏洞          | 建模阶段在画布与故事上确认规则；实现阶段只在极少异常时转发红灯输出                                |
| **双入口字段一致性**     | 全靠助手在同一轮对话里的记忆，长对话极易写岔        | 两条入口各有一张独立切片卡和独立派生负例，错一条就红灯                                            |
| **派生字段越权覆盖**     | 写进提示词里依然经常在 DTO 漏口子，自写单测测不出来 | `input.forbidden_field` 与切片卡 `forbiddenFields` 自动对每个写入端点发起攻击校验                 |
| **协议与并发细节**       | 多半漏测幂等重放、条件 GET 和并发创建互斥           | `evidence test` 原生覆盖 `idempotency.*`、`cache.conditional_get` 与 `concurrency.singleton_race` |
| **更换后端技术栈的成本** | 换语言或换框架等于把单测和胶水重头写一遍            | 只要保留 `.evidence/`，换 Go / Java / Rust 重写后直接跑同一条 `evidence test` 命令                |

## 边界与代价

不要把这套流程套在没有状态约束和跨方权责的简单项目上。例如静态配置后台、单人内部脚本或纯透传代理网关，先建履约模型和故事时间线只会拉长前期准备时间。此外，使用黑盒验收也意味着你的测试服务需要提供干净可重置的测试账本（以及测试用主体凭证或可信网关头），才能在 93 条相互独立的流之间避免状态污染。

一旦系统需要同时管住业务一致性、服务端计算底线和多人/AI 长期迭代，先导出不可篡改的契约和黑盒考卷，远比在 PR 里靠人眼盯防几百行生成代码更省心。

## 下一步

- 把这套工作流应用到自己的业务项目：参考 [用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收](/how-to/ai-coding-workflow)。
- 接通 GitHub Actions 自动化门禁与 `oasdiff` 兼容检查：查看 [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates)。
- 探索更多跨合同与异常补偿模式：浏览 [分级案例与工作流](/guide/examples)。
