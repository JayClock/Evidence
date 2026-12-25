---
title: 锁定 CEL 服务端派生值与能力输出
description: 区分属性来源与 capability-output、编写 CEL derivation 规则，并通过负向 422 用例验证客户端不可伪造服务端计算字段。
docType: how-to
nxProjects:
  - evidence-cel
  - evidence-schema
nxTargets:
  - evidence-cel:test
covers:
  - libs/evidence-cel/src/index.ts
---

# 锁定 CEL 服务端派生值与能力输出

在业务系统里，「单价 × 数量 = 订单总价」、「实际送达时间超过约定窗口时每 24 小时扣 25 元」以及「会员权益计算器核定的权益截止时间」这类服务端计算与外部服务返回绝对不能由调用方在接口请求中手填覆盖。Evidence 通过**字段来源分类 + CEL 派生规则 / 能力输出绑定 + 负向验收步骤**三步把服务端派生纪律锁死。

## 第一步：区分字段来源与 `capability-output`

按 `Cmd/Ctrl+1` 打开**业务概念词典**，选中凭证，再点字段名查看含义和来源。开启「工程信息」可核对技术名和 CEL 表达式。`source.kind` 中的 `fact` 按宿主凭证区分请求形成事实和结果事实，`reference` 按引用目标区分合同参数、领域对象和前序凭证。

| 字段来源或绑定                 | 含义                                                                                 | 是否暴露在创建/提交请求入参                            |
| ------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `request-input`                | 确由本步请求方填报的业务输入（如商品数量 `quantity`、报价单价 `unit_price_minor`）。 | 是（作为接口入参）                                     |
| `contract-term`                | 合同中约定的条款，如数量、单价。                                                     | 直签和经渠道签约时，调用方都按值提交约定条款。         |
| `domain-source`                | 来自领域上下文或标的物档案的既有属性。                                               | 否（从领域实体引用）                                   |
| `negotiation-source`           | 签约前渠道凭证（`rfp` / `proposal`）中填报或形成的参数。                             | 仅作为询价/报价阶段输入                                |
| `preceding-evidence`           | 通过 `reference` 追溯前序凭证的属性。合同不能引用渠道凭证。                          | 以请求 Schema 为准。声明凭证引用不会自动让服务端填值。 |
| `result-fact`                  | 由实际执行动作产生的结果事实（如实际收货件数、确认时间）。                           | 是（确认接口结果输入）                                 |
| `capability-output`            | 由 `role.domain` 或 `role.third_party` 声明的操作契约计算或返回的输出字段。          | **否（物理排除出请求 Schema）**                        |
| `derived` (`derivedByRuleRef`) | 绑定到 `derivation` 类型 CEL 规则，由服务端自动核算并写入目标属性。                  | **否（物理排除出请求 Schema）**                        |

### 什么时候选 CEL `derivation`，什么时候选 `capability-output`？

- **用内联 CEL `derivation`**：确定性的算术、区间扣款、日期加减或前置单据聚合（如 `order.quantity * order.unit_price_minor`）。
- **用边界角色能力 `capability-output`**：涉及复杂领域算法、工作日历/费率表或外部网关调用（如 `video-vip-membership` 中 `role.entitlement-calculator` 的 `calculate_entitlement_window`、`role.payment-channel` 的 `execute_auto_debit`）。先通过 `upsert_entities` 声明操作的 `inputs`、`outputs`、`errors`（`409`/`422`/`502`/`503`）及 `idempotency`，通过 `upsert_relationships` 关联凭证，再用 `upsert_entities`（`source.kind: "capability-output"`，新字段可加 `createFromOutput: true`）绑定到目标属性。

::: warning 待决定的字段来源会阻塞 API 阶段门禁
尚未指定来源、能力输出或派生规则的关键数据在体检中记为待决，会使 `isStageGateReady` 保持关闭：模型依然可以保存到磁盘，但阶段门禁不会放行发布。
:::

## 第二步：编写并绑定 CEL 派生规则

在 `commodity-rfp` 的词典里搜索「订单总价」，核对商品订单合同的 `total_amount_minor`、订购数量和每件单价。「问 AI」会准备一个只读问题，发送前可以编辑。若自己的模型仍缺少规则，回到工程视角的字段审阅，发起建模请求并核对变更。

> 「将订单总价绑定到 `quantity * unit_price_minor` 的 CEL 派生规则，并移除与之冲突的输入来源。」

在采购模型的规则文件里核对绑定、表达式和目标字段。[rule--order-total.json](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/model/rules/rule--order-total.json)

- `bindings.order.ref` 指向订单合同实体 UUID；
- `expression` 使用高精度整数运算（分单位 `int`）计算 `order.quantity * order.unit_price_minor`；
- `target` 指明将结果写回订单的 `total_amount_minor` 属性。

### 分次回款：按截止时刻累计

如果同一请款允许分次支付，单笔确认不必等于应收总额。在 `grow_fulfillment` 的完成规则中，将同币种金额表示为最小货币单位的整数，筛选截至约定时刻（含）已到账的确认，再判断合计是否足额：

```cel
confirmations.filter(c, c.confirmed_at <= request.expired_at).map(c, c.paid_minor_units).sum() >= request.requested_minor_units
```

应收 100 时，先收 40、截止时再收 60 即足额；第二笔晚一秒则只计 40。`sum()` 只接受 CEL `int` 列表，空列表合计为 0。非整数或总额超出有符号 64 位范围会使求值失败，不等同于欠款。

## 第三步：核对 OpenAPI 投影与 HTTP 422 派生负向校验

导出契约后，`total_amount_minor` 仅出现在查询与响应体中，不会出现在签约请求的合法入参里。为了防止后端实现「允许请求体顺带传一个 `total_amount_minor` 并直接落库」，验收编译器会从故事中的成功步骤自动派生 `input.forbidden_field` 负向用例（无需手写拒收步骤）。

在 `.evidence/acceptance/evidence-acceptance.json` 中，`direct-order__neg__sign__input-forbidden-field-total_amount_minor` 专门测试客户端覆盖攻击：

- **`inputs`**：提交 `quantity: 3`、`unit_price_minor: 1500`、`sku: "cotton-01"`，同时故意携带只读派生字段 `total_amount_minor`；
- **`status`**：`422`；
- **`assertions`**：断言响应 `$.code == "input.forbiddenField"`。

导出与定向验证命令：

```sh
evidence export --verify
evidence test --rule input.forbidden_field --target "$TEST_URL"
```

业务规则本身的边界拒绝（如资格门槛或金额上限）则通过规则上的 `counterexamples` 声明；导出后，`total_amount_minor` 以及绑定了 `capability-output` 的字段都不会出现在请求入参中（后者还会为接口契约补上 `502` / `503` 能力异常响应）。如果测试服务没有拒绝手填的总价或违背能力契约，黑盒验收会立即在该步骤亮红灯（对能力错误可使用 `--rule capability.error` 定向筛选）。状态派生（例如凭确认记录与实际交付件数判定是否履约完成）同样适用这一纪律。更多规则语法详见 [DSL 与 JSON Schema 参考](../reference/dsl-schema)。
