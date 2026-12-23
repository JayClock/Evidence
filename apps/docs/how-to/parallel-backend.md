---
title: 后端开发：同一张卡实现两种签约
description: 按能力卡、OpenAPI 与独立验收义务实现直签和按报价签约，核对权限、金额、拒绝条件与回读结果。
docType: how-to
targetsExempt: true
---

# 后端开发：同一张卡实现两种签约

报价签约和直接签约能共用总额计算，不能共用“必须已有报价”这个前置。先实现两个写入口和各自的拒绝路径，不等工作台布局定稿。

## 领取服务任务

从[同一版发布索引](../concepts/parallel-development#start)进入 [#50 工作条目](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md)。只需 `delivery/implementation/` 下的计划、清单和签约卡、`delivery/release/openapi.json` 的两个 POST 及响应模式、`acceptance/evidence-acceptance.json` 的相关义务。以下命令都在**案例仓库根目录**执行，查任务只需 Bash 和 jq。

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | select(.responsibility == "service")
      | {taskId, card, requires, prerequisites, obligations, gaps}'
done
```

用完整的服务任务 ID（前缀 `implementation-task-22479d54`）回查 `plan.json`。`requires` 是工程依赖，`prerequisites` 说明跑这次调用需要什么业务数据。尚未接通报价存储时，可以写条款计算和输入测试，不能宣称关联写入已验证。

## 从请求追到持久化

1. 用 `flowId + occurrenceId` 选卡片 `data.cases[]`。从 `step.route.operationId` 找操作，用 `pointer` 查 OpenAPI 的 `parameters`、`requestBody` 和 `responses`。按 `step.fields` 的来源和 `data.rules` 划分责任，不把响应示例当输入。检查当前主体和资源范围，再校验输入。
2. `direct-order#sign` → `signContractCommodityOrder` → `POST /commodity-orders`。按契约要求 `Idempotency-Key`，不查报价。在案例 `backend/src/main/java/dev/evidence/commodity/` 从 `OrderService.sign` 追到 `OrderStore`。检查同键重试和同键不同参数。
3. `order-from-quotation#sign` → `sign-from-proposal.quotationContractCommodityOrder` → `POST /inquiries/{inquiryId}/quotation/commodity-orders`。先有报价，由询价方经 `order-from-quotation#sign#discover` 取得动作。查看 `InquiryService.sign` 如何在同一事务内按主体读取并锁定、核对条款、写订单和关联报价。核对 `rule.quoted-price` 的时间窗口（含两端）及报价单价，检查并发时不会重复签约。不能只依赖页面有没有按钮。
4. 两条路径都由调用者提供货号、件数、单价。服务生成 `id`、`signed_at` 和 `total_amount_minor`，按 `rule.order-total` 以分为单位相乘。对照 `Order.Terms.totalMinor` 和 `Hal.terms`，核对创建响应和后续详情。下例是按报价签约的请求体，不是响应。

```json
{ "sku": "cotton-01", "quantity": 12, "unit_price_minor": 1250 }
```

## 输出样例与复验

交给客户端和验收者的 PR 应列明运行版本、两项操作、脱敏请求、响应和回读。**应达到的结果**：直签 3 × 1,500 = 4,500 分；按报价 12 × 1,250 = 15,000 分，且有 `ev:proposal`。两者均为 `201` 和 `Location`。另列缺 `quantity`、强传 `total_amount_minor` 的 `422`，错误角色的 `403` 和按报价异主体实例的 `404`。将实测与这些预期分开，失败不改断言。

按[案例 README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md)准备 JDK、Maven、Docker Compose、Node.js 和 npm。安装固定 CLI，核对发布物后再跑工程和真实服务检查：

```sh
scripts/install-evidence
scripts/evidence --version
scripts/evidence export --verify
```

```sh
mvn -f backend/pom.xml test -Dtest=OrderTest,InquiryTest,RepresentationTest
scripts/accept
```

给出单测结果、[本次报告与未执行项](./parallel-acceptance#report)及复验命令。只有实际执行的义务满足、写入与回读一致、拒绝路径无误，才可交付对应服务行为。页面仍需[客户端联调](./parallel-frontend)。

**遇到阻塞：** 案例 `Inquiry.requireMatchingTerms` 还核对询价货号和数量，不据此扩写通用规则；如要允许修改，请业务负责人裁决。若要实现“待签约总数”，先让产品补齐[读取范围和缺失语义](./parallel-product#read-request)，业务方确认可见范围。不要按一页结果猜总数或新增过滤契约。两者都不妨碍先交付已明确的签约路径。
