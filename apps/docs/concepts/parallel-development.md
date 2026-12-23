---
title: 并行研发：从同一版发布物到验收
description: 用商品采购的两次签约分派产品、服务、客户端和验收工作，沿调用实例追到交付结果和变更影响。
docType: concept
---

# 并行研发：从同一版发布物到验收

采购方能直接下单，也能先询价再接受报价。两次签约生成同一种订单。没有现成报价时，后端能写金额计算，前端能回放场景，验收者能查到预期；但谁也不能说真实的按报价签约已经通过。

<script setup>
import { withBase } from 'vitepress'
</script>

<figure class="ev-diagram-card">
  <img :src="withBase('/diagrams/parallel-development-zh.svg')" alt="从同一发布物定位工作单元、验收义务和运行证据" />
  <figcaption class="ev-diagram-caption">故事和规则既说明谁能做什么，也给出验收义务。按角色交付的工作要对照义务实测。虚线指向变更后需要重新检查的工作。</figcaption>
</figure>

| 领取工作                                  | 现在交付给谁                                     | 什么条件满足后才能下结论                       |
| ----------------------------------------- | ------------------------------------------------ | ---------------------------------------------- |
| [产品设计](../how-to/parallel-product)    | 把双方目标、Q1 读取需求和恢复标准交给前后端      | 业务方确认授权与条款；产品方评审体验           |
| [后端开发](../how-to/parallel-backend)    | 向客户端和验收者交付签约实现、拒绝用例及服务版本 | 有隔离账本、角色和真实报价，才能验证经报价签约 |
| [前端开发](../how-to/parallel-frontend)   | 向产品交付类型化请求、两种动作来源和回放记录     | 关闭 Mock 后联调；在真实页面验证状态和金额     |
| [业务验收](../how-to/parallel-acceptance) | 向交付负责人交付独立预期、反例和复验步骤         | 真实服务返回后才判 HTTP；页面和人工评审另列    |

[查看真实并行研发实录](../guide/parallel-record)：四个独立工作区，同一份按货号查订单的约定。每条线都有开工、交付和复验记录。

## 从一条工作链接接手 {#start}

打开[签约工作条目（#50）](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md)和它指定的[发布索引](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md)。只查资料可在线阅读，不需要桌面端、技能或上一次会话。要动手，从[商品采购案例](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md)下载或检出同一提交的完整仓库；以下命令都在**案例根目录**运行。使用四层报告时选用[实测记录（#51）](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md)注明的脚本版本，勿在早期提交上找后来的报告功能。

1. 发布基线是 `48bd63d` 的 `commodity-rfp`。从 `.evidence/INDEX.md` 进入 `delivery/implementation/`。对照工作条目的 `modelDigest`、`policyDigest` 与 `manifest.json`、`plan.json` 的 `source`；再核对清单中切片的 `semanticDigest` 和卡片的 `source.contentDigest`。不符就先确认版本。
2. 从 [tasks.md](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/implementation/tasks.md#L79-L108) 选职责，沿 `plan.json` 的 `occurrences` 和 `sliceKey` 找清单中同项的 `file`，相对于清单打开卡片。也可用案例脚本和 jq 做下面的只读查询，不需要安装 CLI。

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | {responsibility, taskId, requires, card, calls}'
done

card=$(scripts/tasks order-from-quotation 'order-from-quotation#sign' |
  jq -er '.batches[].tasks[] | select(.responsibility == "service") | .card')
jq '.data.cases[]
  | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | select(.occurrenceId == (.flowId + "#sign"))
  | {flowId, occurrenceId, operationId: .step.route.operationId, tier}' "$card"
```

- `direct-order` / `direct-order#sign` → `signContractCommodityOrder`。采购方从根入口直签，故事预期 4,500 分，对应产品功能 D1。
- `order-from-quotation` / `order-from-quotation#sign` → `sign-from-proposal.quotationContractCommodityOrder`。询价方从报价详情发起，预期 15,000 分，对应 Q1。两者都进入 O1 订单视图设计。

只查操作名会混入其他场景。以第二行为例，在[产品追踪表（#48）](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md)查 Q1 的核对与确认决定；按输出的完整 `taskId` 领取服务、客户端或验证任务；用同一对 `flowId + occurrenceId` 查[验收计划](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/acceptance/evidence-acceptance.json)的 `data.obligations`。反过来，从失败步骤的 `flow` 和 `occurrenceId` 查同一张卡时，也要查另一条入口是否共用出错的实现。

把执行提交、职责、决定出处、交付链接、阻塞与解除人、复验结果和未测范围写回[原工作条目](../how-to/ai-coding-workflow#minimal-work-handoff)。在[案例报告](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md)中对照同一版本的两种运行：`scripts/accept` 不选产品层，`scripts/accept --with-ui` 另查真实页面；逐层读 `status` 和 `checks`，人工评审仍待定就保留待定。四层是案例的交付记录，不是 CLI 新增的门禁，也不取代 [Evidence 三道关卡](./three-gates)。

## 要改什么，谁决定？ {#changes}

- **移动提示位置。** 产品决定 Q1 的提示靠近哪个动作，前端改页面。重看桌面、窄屏和键盘操作，确认提示可见、焦点可达、没有误提交。只改位置不用改模型或伪造一次业务调用。
- **总额错一分。** 先对同一订单查 HTTP。响应错，由后端修复共用核算，重跑单测、两次签约和详情回读；仅显示错，由前端修复格式化，重跑真实页面并对照响应。保留原断言。[隔离演练](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/change-drills.md)中两个 `201` 分别返回 4,501 和 15,001 分，都被拒收。
- **缩短报价有效期。** 由业务方裁决，建模方在隔离分支改 `rule.proposal.quotation-deadline`。下面把 `BASE` 指向未改的已发布工作区，在新工作区重新导出。`impact` 查工程任务，`diff` 查接口兼容性；再从产品表反查 Q1 等功能。演练的 48→24 小时未报破坏性 API 变化，旧服务仍算错截止时间。它不是正式决定。重测截止边界、动作失效、签约和页面，保留共用卡的直签回归。旧期限截图与报告失效；影响不明时扩大复验。

```sh
scripts/evidence export
scripts/evidence export --verify
scripts/evidence impact --baseline-workspace "$BASE"
scripts/evidence diff "$BASE" . --format json
```

[桌面建模助手](../how-to/ai-and-mcp)用于讨论或修改模型；本文交接的是下游产品和实现。[主仓库工程检查](../how-to/contributing-and-extending)验证 Evidence 自身。案例服务、数据库、浏览器和[应用验收](../how-to/parallel-acceptance#report)留在案例仓库。
