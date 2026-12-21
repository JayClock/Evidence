---
title: 端到端实录：用 Evidence + AI Coding 交付可验证后端
description: 从同一张能力卡读出直接签约和报价后签约的区别，再用总价覆盖反例和正式 HTTP 验收核对实现。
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

用 `examples/commodity-rfp` 对照两种实现方式，从已发布的能力卡逐步追踪到实际 HTTP 结果。

核心业务规则只有两条签约入口：

- 经询价报价签约（`order-from-quotation`）：沿报价详情的签约链接提交 `{"sku":"cotton-01","quantity":12,"unit_price_minor":1250}`。服务端应算出 12 件 × 1,250 分 = `15,000` 分。
- 直接签约（`direct-order`）：3 件 × 1,500 分，服务端必须算出 `4,500` 分；
- 无论哪条入口，客户端如果在请求体里偷填 `total_amount_minor`，都必须当场返回 HTTP `422`（`input.forbiddenField`）。

## 1. 靠自然语言 Spec 直接让 AI 写代码：三次典型翻车

如果把上面那段业务需求写成一份 800 字 Markdown 说明，直接交给编码助手从零实现并附带测试，通常会连着踩进三个坑：

1. **双入口校验写岔了**：助手先写了 `POST /inquiries/{inquiryId}/quotation/commodity-orders`，按提交的数量和单价算出了总额；半小时后在同一对话里写直接签约 `POST /commodity-orders` 时，却把 `total_amount_minor` 设成了可选入参——“如果客户端传了就直接用，没传再算”。
2. **提示词防线失效**：哪怕需求文档里专门加粗了“**绝不要信任客户端提交的 `total_amount_minor`**”，助手依然顺手把字段留在了请求 DTO 里，只是在文档注释里写了一句“调用方应忽略此字段”。结果外部一发带 `total_amount_minor: 1` 的 `POST` 请求，接口返回 `201` 落库。
3. **单测全部假绿**：助手接着写了 15 个单元测试，测试数据全部按正常入参构造，自我验证全绿。人类看 Diff 时看到“15 passed”，很容易在疲劳中直接合入。

## 2. 改用 Evidence 工作区：四步从红灯修到全量跑绿

现在把工作区换成 `examples/commodity-rfp` 导出的 `.evidence/` 目录，重新走一遍交付过程。

### 第一步：核对发布产物

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence context 'direct-order#sign' --flow direct-order --workspace examples/commodity-rfp --audience frontend
pnpm evidence context 'order-from-quotation#sign' --flow order-from-quotation --workspace examples/commodity-rfp --audience testing
```

从 `.evidence/INDEX.md` 导航，打开 `.evidence/delivery/docs/index.html` 离线浏览接口。若使用旧工作区，请先按[迁移说明](../reference/workspace-layout#迁移已有工作区)重建发布产物。

### 第二步：查阅两条签约用例

从 `.evidence/INDEX.md` 进入 `tasks.md`，分别查客户端与服务端任务。`interactions.md` 按调用实例说明输入、动作与结果。

在 `.evidence/delivery/implementation/manifest.json` 中查找 `signContractCommodityOrder`，按该项的 `file` 打开能力卡。用 `data.cases` 比较 `direct-order#sign` 和 `order-from-quotation#sign`。每个用例绑定自己的计算、前置链路和详情读取。直接签约无需报价；报价后签约从报价提供的动作出发，返回新订单的 `Location`。命令和共用协议见[单卡工作流](../how-to/ai-coding-workflow)。

在源码仓库启动参考服务并加载本地测试凭据：

```sh
# 终端 1：启动参考服务（默认监听 8080）
pnpm example:commodity-rfp:server

# 终端 2：加载本地测试主体凭证
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
```

### 第三步：复现总价覆盖拒收

对测试服务执行禁填字段检查。切换场景前重置测试账本。

```sh
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field --verbose
```

提交 `total_amount_minor` 必须返回 `422` 和问题类型 `https://evidence.local/problems/input.forbiddenField`。如果服务端返回 `201`，把失败调用、操作的 `contract.forbiddenFields` 和 `.evidence/delivery/implementation/triage.json` 中的 `forbidden-field-accepted` 交给实现人员。共用的 `protocol.json` 说明先检查角色，再校验字段。可按 [Bruno 交接说明](../how-to/ai-coding-workflow) 回放已映射的前置链和反例。

桌面端按 `Shift+D` 打开工程视角，选中对应故事步骤并打开链式联调。使用测试后端回放前置，再选中反例查看响应。

### 第四步：回放完整计划并核验产物

要核对真实客户端的金额呈现和实际提交字段，请运行 [采购参考客户端](https://github.com/JayClock/Evidence/blob/main/examples/commodity-rfp/README.md#运行-web-客户端验收)。它与以下 HTTP 回放分别取证。

```sh
pnpm example:commodity-rfp:accept
pnpm evidence export --workspace examples/commodity-rfp --verify
```

第一条命令用临时端口上的参考服务运行当前验收计划，并打印实际流程数、步骤数与漂移数。第二条只核验导出文件。运行 `pnpm example:commodity-rfp:accept-python` 可以用 Python 实现回放同一计划。

## 3. 两种方式实测对比

| 观察项                   | 靠自然语言 Spec + 自写单测                          | Evidence 切片索引 + 黑盒 HTTP 验收                                                                |
| ------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **人类在哪一步介入**     | 代码写完后通读几百行实现代码，靠肉眼找漏洞          | 建模阶段在画布与故事上确认规则；实现阶段只在极少异常时转发红灯输出                                |
| **双入口字段一致性**     | 全靠助手在同一轮对话里的记忆，长对话极易写岔        | 两条入口各有一张独立切片卡和独立派生负例，错一条就红灯                                            |
| **派生字段越权覆盖**     | 写进提示词里依然经常在 DTO 漏口子，自写单测测不出来 | `input.forbidden_field` 与切片卡 `forbiddenFields` 自动对每个写入端点发起攻击校验                 |
| **协议与并发细节**       | 多半漏测幂等重放、条件 GET 和并发创建互斥           | `evidence test` 原生覆盖 `idempotency.*`、`cache.conditional_get` 与 `concurrency.singleton_race` |
| **更换后端技术栈的成本** | 换语言或换框架等于把单测和胶水重头写一遍            | 只要保留 `.evidence/`，换 Go / Java / Rust 重写后直接跑同一条 `evidence test` 命令                |

## 边界与代价

每条独立流程开始前重置测试账本和种子，并使用测试主体凭据，避免上一条流程的状态影响当前结果。

一旦系统需要同时管住业务一致性、服务端计算底线和多人/AI 长期迭代，先导出不可篡改的契约和黑盒考卷，远比在 PR 里靠人眼盯防几百行生成代码更省心。

## 下一步

- 把这套工作流应用到自己的业务项目：参考 [用 Evidence 驱动 AI Coding：任务上下文划分与增量黑盒验收](/how-to/ai-coding-workflow)。
- 接通 GitHub Actions 自动化门禁与 `oasdiff` 兼容检查：查看 [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates)。
- 探索更多跨合同与异常补偿模式：浏览 [分级案例与工作流](/guide/examples)。
