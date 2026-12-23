---
title: 前端开发：从场景回放到真实签约
description: 用发布的 TypeScript 类型和场景包准备客户端，比较直签与报价签约的动作来源，分开记录回放、联调与页面结果。
docType: how-to
targetsExempt: true
---

# 前端开发：从场景回放到真实签约

报价方刚提交的报价响应里没有签约动作。换成询价方后，要重新读报价，不能复用对方的响应。先把这次切换做成可检查的客户端行为。

## 开始条件与最少阅读

按[发布索引和任务查询](../concepts/parallel-development#start)选 `client` 任务。对照 [Q1 和 D1 产品决定](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md)、`delivery/implementation/interactions.md`、同一签约卡的两个 `data.cases` 和 `delivery/release/interaction-map.json`。本例已发布 [api.d.ts](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/development/types/api.d.ts) 和[场景包](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/development/mock/scenarios.json)，不必等真实报价。命令从**案例根目录**执行。

从 `frontend/src/` 导入类型，按 `step.route.operationId` 分别取操作。示例只投影请求字段；类型检查不会替你从运行时对象中删除总额。

```ts
import type { operations } from '../../.evidence/delivery/development/types/api';

type Direct = operations['signContractCommodityOrder'];
type Quoted = operations['sign-from-proposal.quotationContractCommodityOrder'];
type Terms = Quoted['requestBody']['content']['application/json'];

type DirectBody = Direct['requestBody']['content']['application/json'];

export function signingBody({ sku, quantity, unit_price_minor }: Terms): DirectBody {
  return { sku, quantity, unit_price_minor };
}
```

- **D1 · `direct-order#sign`**：以采购方身份从 `GET /` 当前响应的 `_links` 找 `ev:sign-commodity-order`。沿 `href` 提交，按契约带 `Idempotency-Key`。没有询价与报价步骤。
- **Q1 · `order-from-quotation#sign`**：先询价、报价，再由询价方在 `order-from-quotation#sign#discover` 从报价详情取同名动作。按[读取需求](./parallel-product#read-request)核对询价与报价，确认后才提交。不要拼 URL、沿用旧链接或自动改走直签。换主体或单据时清空动作，忽略上一请求的迟到响应。

## 回放并保存对照样例

用 jq 比较两个流程开头的请求、角色及响应动作。按报价流程已含磋商前置：前三步为询价、发现报价动作和报价，第四步才读到询价方的签约动作。直签回放第一步就是 POST，不能用它证明根入口已经正确展示。

```sh
jq '.data.flows[] | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | {flowId, steps: [.steps[] | {occurrenceId, roleRef, actorSlot, request,
      status: .response.status, action: .response.body._links["ev:sign-commodity-order"]}]
      | .[:5]}' .evidence/delivery/development/mock/scenarios.json
```

按[案例 README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md)运行 `scripts/install-evidence`，核对 `scripts/evidence --version`。在一个终端启动回放：

```sh
scripts/evidence mock --flow direct-order --port 4010
```

在另一个终端从同一目录发送直签场景的第一步。这里使用场景包的固定路径和合成身份，仅用于回放，不是应用发现地址或登录的办法。

```sh
role=$(jq -er '.data.flows[] | select(.flowId == "direct-order") | .steps[0].roleRef' \
  .evidence/delivery/development/mock/scenarios.json)
curl -i http://127.0.0.1:4010/commodity-orders \
  -H 'X-Evidence-Session: signing' -H "X-Evidence-Role: $role" -H 'X-Evidence-Actor: primary' \
  -H 'Idempotency-Key: scenario-1' -H 'Content-Type: application/json' \
  --data '{"sku":"cotton-01","quantity":3,"unit_price_minor":1500}'
```

**预期回放记录：** `201`、`X-Evidence-Mock`、`total_amount_minor: 4500`。重来可用 `curl -X POST -H 'X-Evidence-Session: signing' http://127.0.0.1:4010/__evidence/reset`。停止后改用 `scripts/evidence mock --flow order-from-quotation --port 4010`，按上面输出的步骤依次发送 `request`，每步都带 `X-Evidence-Session: signing`，用 `roleRef` 和 `actorSlot` 填角色和主体头，别直接跳到签约。预期 12 件 × 1,250 分，返回 15,000 分和 `ev:proposal`。把动作出处、实际请求和响应、未覆盖项一起交给产品和后端。回放不是可随意浏览的应用服务，并发竞争等缺口要另测。

## 阻塞与完成依据

真实服务未就绪时只交付类型化请求、状态处理和回放记录。等[后端](./parallel-backend)交付相同版本后，关闭 Mock 和 MSW 拦截，改连测试服务。按 README 准备服务依赖，运行：

```sh
npm --prefix frontend ci
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)
scripts/accept --with-ui
```

对照 `frontend/src/PurchaseForm.vue`、`QuotationPanel.vue` 和 `OrderReceipt.vue` 复核真实页面。检查两种路径的提交、详情金额（45.00 元、150.00 元）和角色切换。动作消失时能刷新或返回，不重复提交；读取失败不能伪装成“报价过期”。保存桌面与窄屏截图、脱敏网络记录、控制台情况和[本次验收证据](./parallel-acceptance#report)。按[产品标准](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md)逐项注明实测、未测和待人工评审；构建或 Mock 成功都不能代替这些结果。
