---
title: 业务验收：先锁定预期，再核对实测
description: 从签约调用实例定位金额断言与拒绝用例，独立核对真实 HTTP 结果、漏跑范围和产品证据。
docType: how-to
targetsExempt: true
---

# 业务验收：先锁定预期，再核对实测

两个签约都返回 `201`，其中一笔却多算一分。要在服务可用之前就说清凭什么拒收，先领取[签约交接中的验收准备任务](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md)，不要从实现代码或某次成功响应抄预期。

## 开始条件与最少阅读

按[共同基线](../concepts/parallel-development#start)从 [`.evidence/INDEX.md`](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md) 找 `delivery/implementation/plan.json` 和清单指向的卡片。在**案例仓库根目录**用 Bash 和 jq 选 `verification` 任务。记录完整 ID、`requires` 指向的服务任务、业务前置和 `gaps`，不用先启动服务。

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | select(.responsibility == "verification")
      | {taskId, card, requires, prerequisites, obligations, gaps}'
done
```

对卡片的 `data.cases` 与 `acceptance/evidence-acceptance.json` 的 `data.obligations` 同时限定流程和调用。沿 `obligationId` 留下可复核的原始依据，别把同一任务的全部义务都算在一次调用上。

```sh
jq '.data.obligations[]
  | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | select(.occurrenceId == (.flowId + "#sign"))
  | select(.assertion.kind == "json-equal" and .origin.field.name == "total_amount_minor")
  | {flowId, occurrenceId, operationId, obligationId, assertion}' \
  .evidence/acceptance/evidence-acceptance.json
```

## 输出样例：交给验收负责人的预期单

**状态：仅准备，HTTP 尚未运行。** 两项由 `verification` 任务（ID 前缀 `implementation-task-f433ea4b`）覆盖，依赖 `service` 任务（前缀 `implementation-task-22479d54`）。总额由 `rule.order-total` 给出，按 `json-equal` 比较 `$["total_amount_minor"]`，单位是分。

- `direct-order` / `direct-order#sign`，smoke：空账本起步，采购方直签，携带幂等键。3 × 1,500 = **4,500**。
- `order-from-quotation` / `order-from-quotation#sign`，happy：独立账本，先询价、报价，询价方再发现签约动作。12 × 1,250 = **15,000**。两项均查 `201`、`Location` 和详情回读，后者还查 `ev:proposal`。

**反例：** 沿同样前置走到签约，在合法请求中额外提交 `total_amount_minor`。下面找的是派生流程自己的 `#reject`，不是正向 `#sign`，也不是它前面成功创建询价的 `201`。

```sh
flow=order-from-quotation__neg__sign__input-forbidden-field-total_amount_minor
jq --arg flow "$flow" '.data.obligations[]
  | select(.flowId == $flow and .occurrenceId == ($flow + "#reject"))
  | {obligationId, assertion}' .evidence/acceptance/evidence-acceptance.json
```

预期 `422`。在 `data.flows[]` 按 `id` 找该流程，对照 `steps[]` 的角色、请求和顺序。把变量改为 `direct-order__neg__sign__input-forbidden-field-total_amount_minor` 查另一条拒绝。再按相同方法查后缀 `__neg__sign__input-missing-required-quantity` 的缺件数反例。清单交付时附上这几条查询和未测范围。

## 在案例仓库复验并读报告 {#report}

选择[四层实测记录（#51）](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md)指定的应用提交与脚本，不拿早期提交的输出目录代替。按[案例 README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md)准备 JDK 17、Maven 3.9、Docker Compose v2、符合要求的 Node.js 22、npm 和 jq。停用 Mock 与 MSW。脚本会启动临时数据库和实际服务，管理测试主体与隔离数据，不指向生产环境。

```sh
scripts/install-evidence
scripts/evidence --version
scripts/evidence export --verify
scripts/accept
```

另一次运行加入真实页面：

```sh
npm --prefix frontend ci
(cd frontend && npx playwright install chromium)
scripts/accept --with-ui
```

每次都保存退出状态和脚本打印的独立 `.evidence/reports/run.*/summary.json`。把 `SUMMARY` 设为**本次**打印的文件路径，不拼接两次结果。

```sh
jq '.layers | map_values({status, checks})' "$SUMMARY"
```

- `model`：对照发布基线、故事与导出一致性。漂移先核实来源，不能重写发布物来消除失败。
- `business`：检查真实 HTTP 的预期范围、实际执行数、未满足义务和原始结果。按 `suites[].steps[]` 的 `flow`、`occurrenceId` 与 `assertions` 对照上面的预期单。服务未启动、环境失败、零用例、缺报告、漏跑或跳过必测项都不能写通过。
- `engineering`：列明运行过的单测、集成检查和构建；若前置失败，分别记录失败原因与后续哪些没有执行。
- `product`：不带 `--with-ui` 是 `not_selected`。带参数时按 [D1、Q1、O1 等功能](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md)核对实际页面和屏幕范围；`pending_review` 表示人工评审未完成，即使自动用例通过也不是整体验收完成。

**退回示例：** [真实隔离演练](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/change-drills.md)中，`order-from-quotation#sign` 返回 15,001 分，按原断言拒收；从报告反查 `scripts/tasks` 和 `triage.json` 交给[后端](./parallel-backend)。若响应为 15,000 而页面错，则附网络记录和截图交给[前端](./parallel-frontend)。保留失败证据，修复后用同一范围复验。向交付负责人提交案例与模型版本、工具和环境、各层结论、原始报告链接、未执行原因、解除人和命令。旧版成功报告只能说明旧版对应范围。
