# 锁定 CEL 服务端派生值

在业务系统里，「单价 × 数量 = 订单总价」、「实际送达时间超过约定窗口时每 24 小时扣 25 元」这类计算绝对不能由调用方在接口请求中手填覆盖。Evidence 通过**字段来源分类 + CEL 派生规则 + 负向验收步骤**三步把服务端派生纪律锁死。

## 第一步：区分五类字段来源

在桌面端打开 **总台账（`Cmd/Ctrl+1`）** 并展开任意实体的属性，每个关键字段都会实时标注由传感器分类的来源类型：

| 来源标识             | 含义                                                                                 | 是否暴露在创建/提交请求入参     |
| -------------------- | ------------------------------------------------------------------------------------ | ------------------------------- |
| `request-input`      | 确由本步请求方填报的业务输入（如商品数量 `quantity`、报价单价 `unit_price_minor`）。 | 是（作为接口入参）              |
| `contract-term`      | 沿用合同中约定的固定条款参数（如约定套餐天数、基准运费）。                           | 否（由合同投影/带出）           |
| `domain-source`      | 来自领域上下文或标的物档案的既有属性。                                               | 否（从领域实体引用）            |
| `preceding-evidence` | 从前置凭证继承或带出的编号与事实（如选中报价编号、支付流水引用）。                   | 仅按路径/关联引用               |
| `result-fact`        | 由实际执行动作产生的结果事实（如实际收货件数、实际扣款流水号）。                     | 是（确认接口结果输入）          |
| `derivedByRuleRef`   | 绑定到 `derivation` 类型 CEL 规则，由服务端自动核算并写入目标属性。                  | **否（物理排除出请求 Schema）** |

::: warning 待决定的字段来源会阻塞 API 阶段门禁
尚未指定来源或尚未绑定规则的关键数据在体检中记为警告，但会使 `isStageGateReady` 保持关闭：模型依然可以保存到磁盘，但阶段门禁不会放行发布。
:::

## 第二步：编写并绑定 CEL 派生规则

以 `examples/commodity-rfp` 为例：在总台账搜索「总价」，定位《商品订单合同》的 `total_amount_minor`。如果误把它锁成 `request-input`，可直接在字段旁调用 AI 操作：

> 「将订单总价绑定到 `quantity * unit_price_minor` 的 CEL 派生规则，并移除与之冲突的输入来源。」

下面直接展示仓库中已校验的规则源文件 `rule--order-total.json`：

<<< @/../../examples/commodity-rfp/.evidence/model/rules/rule--order-total.json

- `bindings.order.ref` 指向订单合同实体 UUID；
- `expression` 使用高精度整数运算（分单位 `int`）计算 `order.quantity * order.unit_price_minor`；
- `target` 指明将结果写回订单的 `total_amount_minor` 属性。

## 第三步：核对 OpenAPI 投影与 HTTP 422 负向用例

导出契约后，`total_amount_minor` 仅出现在查询与响应体中，不会出现在签约请求的合法入参里。为了防止后端实现「允许请求体顺带传一个 `total_amount_minor` 并直接落库」，应在故事中添加显式的负向验收步骤。

在 `examples/commodity-rfp/.evidence/model/stories/story--direct-order.json` 中，`reject-price-override` 步骤专门测试覆盖攻击：

- **`inputs`**：提交 `quantity: 3`、`unit_price_minor: 1500`，同时故意传入 `total_amount_minor: 1`；
- **`expectedStatus`**：`422`；
- **`expect`**：断言响应 `$.error == "INVALID_INPUT"`。

导出与验证命令：

```sh
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence test --workspace examples/commodity-rfp --filter direct-order --target "$TEST_URL"
```

如果测试服务没有拒绝手填的总价，黑盒验收会立即在该步骤亮红灯。状态派生（例如凭确认记录与实际交付件数判定是否履约完成）同样适用这一纪律。更多规则语法详见 [DSL 与 JSON Schema 参考](../reference/dsl-schema)。
