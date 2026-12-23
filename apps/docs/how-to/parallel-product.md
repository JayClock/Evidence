---
title: 产品设计：交付一项可实现的读取需求
description: 从采购和供货双方的工作目标出发，写清报价详情的字段来源、可用动作、缺失状态与恢复标准。
docType: how-to
targetsExempt: true
---

# 产品设计：交付一项可实现的读取需求

采购方看见了报价，就可以签约吗？先把“报价存在”“我能看这份报价”“我现在能办理”分开。交给开发者的第一项工作是 Q1：让收到报价的人有足够信息决定是否进入签约。

## 开始条件与最少阅读

按[共同基线](../concepts/parallel-development#start)核对[签约条目](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md)，打开 [#53 双角色样例](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/product-context.md)和[独立试用稿](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/quotation-review.md)。设计不需要服务。以下路径从案例根目录的 [`.evidence/INDEX.md`](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md) 进入；使用浏览器即可，没有 `--audience product` 这个 CLI 选项。

1. 从 `stories/story.md` 的询价、报价和两种签约列出谁等谁。采购企业以询价方身份发询价，等报价方回应，再核对报价；进入订单后，采购方要找履约进度。供货企业以报价方身份找待报价询价，报价后等对方决定；成为订单供货方后凭合同请款、查凭证。两家企业各自跨了角色，不能假定账号自动继承权限。
2. 对照 `delivery/release/interaction-map.json` 的 `roles`、`resources` 和 `problems`，再查签约卡的 `data.cases`。`direct-order#sign` 从根入口办理，D1 不需要虚构报价。`order-from-quotation#sign` 前有报价和 `#sign#discover`。后者是 Q1 的依据，不能把供货方收到报价结果时的动作搬给询价方。
3. 在 OpenAPI 核对两张单据，再查验收计划要求哪些链接。也可在案例根目录用 jq 摘录：

```sh
jq '.components.schemas | {rfp_inquiry, proposal_quotation}
  | map_values(.properties | keys)' .evidence/delivery/release/openapi.json
jq '.data.flows[] | select(.id == "order-from-quotation") | .steps[]
  | select(.occurrenceId == "order-from-quotation#sign#discover")
  | {actingRoleRef, requiredLinkRels, forbiddenLinkRels}' \
  .evidence/acceptance/evidence-acceptance.json
```

## 交给前后端和验收者的样例 {#read-request}

**Q1 · 查看选中的报价并决定是否进入签约**（设计样例，见[功能规格与追踪表](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md)，不是已交付的聚合接口）。

- **范围与顺序：** 当前询价方从 `GET /` 的 `ev:inquiries` 进入，沿分页和条目 `self` 查询价，再沿 `ev:proposals` 选报价。保留服务顺序和返回位置，不加筛选；若从报价进入，沿可见的 `ev:rfp` 取关联询价。只读当前主体可见的资料。
- **展示事实：** `rfp_inquiry` 提供 `sku` 和 `quantity`，`proposal_quotation` 提供 `unit_price_minor`、`quoted_total_minor`、`started_at` 和 `expired_at`。试用首稿漏了关联询价；读不到时提示“询价资料暂不可用”，不填零、不倒推数量。暂不进入确认是产品选择，不是服务新规。
- **动作与去向：** 查看不会创建订单。资料齐且当前报价给出 `ev:sign-commodity-order` 时才提供核对入口，最后确认才提交。动作消失就刷新或返回 I1，不猜是过期，不转 D1。读取失败单独提示：401 重新认证、403 核对身份、404 当前不可访问。签约成功保留结果，有权读订单再进 O1 和 T1，不自动重签。
- **范围外：** B1 采购工作台、S1 供货工作台如何汇总、排序和提醒，另交产品负责人确认。集合只有 `cursor` 和 `limit` 不代表能按待办筛选，更不能把一页当总数。

## 阻塞与完成依据

若有人要求自动切换订单身份，或允许修改原询价件数，交业务负责人确认角色关联及条款。未确认时可继续设计只读核对与失败恢复，不开放改量。合同有 `ev:proposal` 可沿链接追溯；少了链接不能断定一定直签。

在[案例原型](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/prototype.html)评审有动作、无动作、关联资料不可读和成功后不可读订单四种状态；未演示的状态标为待验证。把评审决定、未决人、Q1 与调用、[客户端任务](./parallel-frontend)及[验收依据](./parallel-acceptance)写回追踪表。另一位开发者能据此指出每个字段从哪读、缺了怎么办，才算交接完成。真实页面证据另见[案例报告](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md)。
