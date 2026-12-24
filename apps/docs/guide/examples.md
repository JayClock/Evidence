---
title: 分级案例与工作流
description: 按业务领域与工程工作流浏览案例，从入门建模到契约演进、异步回调和分服务验收。
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
---

# 分级案例与工作流

可以从桌面内置模板开始建模，也可以打开下表中的业务模型。运行应用验收时，请按各案例仓库的 README 操作。

在示例仓库选择 **Code → Download ZIP** 或克隆仓库，再在桌面端打开包含 `.evidence/` 的目录。订单演进的 `v1` 和 `v2` 在同一仓库，可以分别打开。

## 按案例反查模式 {#patterns-by-example}

以下关联以锁定版本的故事为依据。点击模式可查看适用条件、待确认问题和故事步骤。[按业务意图查找模式](../concepts/business-patterns#patterns)

- `column-subscription` · [条件退款](../concepts/business-patterns#conditional-refund)
- `commodity-rfp` · [询价报价](../concepts/business-patterns#request-quote) · [直接签约](../concepts/business-patterns#direct-contract) · [有效期](../concepts/business-patterns#validity-window)
- `freight-dispatch` · [跨合同引用](../concepts/business-patterns#cross-contract-reference)
- `home-renovation` · [有效期](../concepts/business-patterns#validity-window)
- `insurance-claim` · [第三方核验](../concepts/business-patterns#third-party-verification)
- `lab-testing-commission` · [异步履约](../concepts/business-patterns#async-fulfillment)
- `network` · [询价报价](../concepts/business-patterns#request-quote) · [有效期](../concepts/business-patterns#validity-window) · [分阶段履约](../concepts/business-patterns#staged-delivery)
- `saas-usage-billing` · [周期计费](../concepts/business-patterns#periodic-billing)
- `sprint-delivery` · [分项履约](../concepts/business-patterns#itemized-delivery)
- `venue-booking-cancellation` · [条件退款](../concepts/business-patterns#conditional-refund)

## 业务领域案例

| 梯度                                | 案例名称                                                                                                                                              | 核心建模模式与关键验证点                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**                       | [`commodity-rfp`](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557)（商品询价与订单签约）     | 经报价签约与直接签约两条入口共用订单合同；CEL 核算总额；HTTP 422 拒收客户端覆盖总价；第三方占位凭证。                                                                                                                                                                                                               |
| **L2 · 时间窗**                     | [`venue-booking-cancellation`](https://github.com/evidence-modeling/example-venue-booking-cancellation)（场地预订与阶梯退改）                         | 按 72 / 24 小时阶梯退押金，已核销拒绝取消，超售后升级并赔付差价。                                                                                                                                                                                                                                                   |
| **L2 · 一对多**                     | [`sprint-delivery`](https://github.com/evidence-modeling/example-sprint-delivery)（研发敏捷迭代交付）                                                 | 一次认领迭代清单后，逐条登记多个用户故事确认，完成规则按清单编号去重与迭代窗口汇总校验。                                                                                                                                                                                                                            |
| **L2 · 多对一**                     | [`performance-agreement`](https://github.com/evidence-modeling/example-performance-agreement)（销售绩效协议）                                         | 一份大客户签约凭证同时核销年度与季度销售 KPI；缺少经理复核回执时，锁账请求预期返回 HTTP 409。                                                                                                                                                                                                                       |
| **L2 · 规则反例**                   | [`network`](https://github.com/evidence-modeling/example-network)（官网改版设计与源文件交付）                                                         | 沿 17 步旅程核对定金、定稿和尾款的前置条件，以及两轮免费大改的次数限制。                                                                                                                                                                                                                                            |
| **L2 · 周期计费**                   | [`saas-usage-billing`](https://github.com/evidence-modeling/example-saas-usage-billing)（SaaS 周期用量计费）                                          | 多笔用量按账期核销，超额分档计价，欠费冻结与补缴恢复。                                                                                                                                                                                                                                                              |
| **L3 · 凭证核验**                   | [`insurance-claim`](https://github.com/evidence-modeling/example-insurance-claim)（保险理赔与复议）                                                   | 核对报案、定损与费用票据，按免赔额、比例和上限赔付，支持拒赔后补件复议。                                                                                                                                                                                                                                            |
| **L3 · 多协议出版协作与凭证角色化** | [`column-subscription`](https://github.com/evidence-modeling/example-column-subscription)（内容专栏订阅与多协议出版协作）                             | 通过 `plays_role` 统一接入第三方代付与预付费账户双支付渠道；覆盖 `pre_contract` 立项提案门槛、作者创作与跨合同版税抵扣结算、编辑目标驳回重提与周度进度溯源、24 小时超时门禁以及断更退款与作者违约赔付递归边界。                                                                                                     |
| **L3 · 共享标的与角色扮演**         | [`video-vip-membership`](https://github.com/evidence-modeling/example-video-vip-membership)（在线视频会员订阅与自动续费）                             | 会员服务与自动续费两份协议共享套餐标的物；同一「订阅用户」通过 `Party → role.party` 担任不同协议角色；《自动代扣确认》通过 `Evidence → role.evidence` 在不拆虚拟步骤的前提下扮演《充值确认》；通过 `role.domain`/`third_party` 声明权益计算器与支付通道 `capability-output`；含首期/次期续费与冷静期 422 退款分支。 |
| **L3 · 跨协议结算**                 | [`freight-dispatch`](https://github.com/evidence-modeling/example-freight-dispatch)（三方货运调度与托运履约）                                         | 结算合同直接引用托运合同的卸货与签收回执；对比提前 8 小时送达（85,000 分）与逾期 26 小时扣款（80,000 分）。                                                                                                                                                                                                         |
| **L3 · 多渠道协商**                 | [`multi-channel-retail`](https://github.com/evidence-modeling/example-multi-channel-retail)（多渠道零售）                                             | 购物车选择多件商品并核算组合价；企业买家两轮协商后接受终版报价。两条渠道共用采购订单合同，验收检查不得覆盖议定金额。                                                                                                                                                                                                |
| **L3 · 领域自治与跨上下文**         | [`home-renovation`](https://github.com/evidence-modeling/example-home-renovation)（房屋装修招标与施工履约）                                           | 从房产 URI 发起设计招标，再按中选方案签约与验收，核对写入归属与整树 ETag。                                                                                                                                                                                                                                          |
| **L3 · 异步检测**                   | [`lab-testing-commission`](https://github.com/evidence-modeling/example-lab-testing-commission)（第三方合规检测委托）                                 | 资质与采样交接门槛、第三方回调与结果轮询、引用原样品复检。                                                                                                                                                                                                                                                          |
| **L4 · 四方协作与医保结算**         | [`outpatient-dispensing`](https://github.com/evidence-modeling/example-outpatient-dispensing)（门诊处方外配与医保结算）                               | 跨三份约定追溯外配处方，核对院内审方与药店复核，以医保结算回执作为费用分担凭证，结清个人应付部分后发药。                                                                                                                                                                                                            |
| **L4 · 企业经营与核算**             | [`enterprise-operation`](https://github.com/evidence-modeling/example-enterprise-operation/tree/0e5cfb2c37174e92ebdc93c5db32d6bd021bd8b4)（远山制造） | 从验收利润回查领料与工资，对比回款和到期应付，核对案例账簿。请用 Git LFS 克隆。                                                                                                                                                                                                                                     |

<script setup>
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

## 专栏订阅的四个业务问题 {#subscription}

打开 `column-subscription`，按问题选择演示。新增云桥支付使用独立副本，其余三个专题使用原始示例。

<DemoFilm selectable scene="subscription-proof" title="谁能证明这笔 39 元已付？">
  内容提供方出账，第三方支付机构或预付账户发行方出具实付凭证。订阅方登记到账，内容提供方核验后开通。
</DemoFilm>

<DemoFilm selectable scene="payment-channel" title="新增云桥代付，原渠道还能用吗？">
  在示例副本里新增云桥委托、指令与划款回执。第三方代付、预付账户和云桥分别回放，三条旅程沿用同一账单、足额 39 元与 24 小时期限的核验条件。云桥回执编号的核验结果仍待确认。
</DemoFilm>

<DemoFilm selectable scene="royalty" title="为什么作者最终收到 8.40 元？">
  两笔各 39 元的到账合计 78 元。按创作协议分成 30% 得到 23.40 元，扣除预付的 15 元，结算回执记录实付 8.40 元。
</DemoFilm>

<DemoFilm selectable scene="discontinued-refund" title="断更后，谁向谁退款或赔偿？">
  创作协议下，作者向平台支付 100 元违约金。订阅合同下，平台向读者退回 39 元。两项申请各有回执，可分别核对实付金额。
</DemoFilm>

## 工程工作流专题

- 起草练习场提供公开合同、服务蓝图和口头需求，用于练习起草与审阅。[起草练习场 README](https://github.com/evidence-modeling/example-ingestion-playground#readme)
- 订单演进比较 `v1` 和 `v2`，分别验证回归门禁与增量完成门禁。[订单契约演进 README](https://github.com/evidence-modeling/example-order-evolution#readme)
- 货运分服务验收将托运依赖指向独立的 HTTP 端点，专门验证结算。[货运调度 README](https://github.com/evidence-modeling/example-freight-dispatch#readme)
- 完整采购应用提供服务与浏览器验收入口。[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme)

订单和货运案例使用 Node.js 22.22.2 或更新的 22.x 版本。在各自仓库根目录运行 `scripts/install-evidence` 与 `scripts/evidence --version`。输出应为 `evidence/<版本>`，版本与仓库根目录的 `.evidence-cli-version` 一致。业务命令与测试环境以案例 README 为准。

## 采购签约与场景回放

这个离线回放使用公开的采购模型。在模型工作区根目录用已安装的 CLI 执行命令。将以下选项合并到 `.evidence/config.json` 可生成三类开发产物。仅使用 HTTP 时可设 `"development": {"mock": ["http"]}`。完整应用的运行方式见案例仓库。[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme)

```json
{
  "delivery": {
    "development": {
      "types": ["typescript"],
      "mock": ["http", "msw"]
    }
  }
}
```

```sh
evidence export
evidence export --verify
```

### 读取 TypeScript 类型

下游示例文件与 `.evidence/` 同级。类型由 OpenAPI 3.1 决定，成功响应使用 HAL，错误响应使用 Problem Details。

```ts
import type { operations } from './.evidence/delivery/development/types/api';

type Sign = operations['signContractCommodityOrder'];
type Input = Sign['requestBody']['content']['application/json'];
type Order = Sign['responses'][201]['content']['application/hal+json'];
type Problem = Sign['responses'][422]['content']['application/problem+json'];

const input: Input = { sku: 'cotton-01', quantity: 3, unit_price_minor: 1500 };
const receipt = (order: Order) => [order.id, order.signed_at, order.total_amount_minor];
const field = (problem: Problem) => problem.errors?.[0]?.pointer;
```

把 `id`、`signed_at` 或 `total_amount_minor` 加入 `input` 对象字面量，类型检查应失败。服务仍要在运行时拒绝禁填字段。只想使用自己的生成器时，可直接读取 `.evidence/delivery/release/openapi.json`。

### 只用 HTTP 回放

```sh
evidence mock --flow direct-order --port 4010
```

在另一个 Bash 终端用 `jq` 取出 `direct-order#sign` 的角色与请求体。请求购买 `cotton-01` 3 件，单价 1,500 分。

```sh
scenarios=.evidence/delivery/development/mock/scenarios.json
base=http://127.0.0.1:4010
flow=direct-order
sign=$(jq -ce --arg id "$flow" '.data.flows[] | select(.flowId == $id) | .steps[0]' "$scenarios")
curl -i "$base/commodity-orders" \
  -H 'X-Evidence-Session: demo' \
  -H "X-Evidence-Role: $(jq -r '.roleRef' <<< "$sign")" \
  -H 'Content-Type: application/json' -H 'Idempotency-Key: order-1' \
  --data "$(jq -c '.request.body' <<< "$sign")"
```

应收到 `201`、`X-Evidence-Mock: 1` 和总价 `4500`。核对 `Location` 与 `_links.self.href` 指向同一订单。下一步 `direct-order#bill#discover` 由请款方读取该订单，使用同一会话和下一步的角色。读取后重置会话。

```sh
next=$(jq -ce '.data.flows[] | select(.flowId == "direct-order") | .steps[1]' "$scenarios")
curl -i "$base$(jq -r '.request.path' <<< "$next")" \
  -H 'X-Evidence-Session: demo' -H "X-Evidence-Role: $(jq -r '.roleRef' <<< "$next")"
curl -i -X POST -H 'X-Evidence-Session: demo' "$base/__evidence/reset"
```

### 在下游项目接入 MSW

在下游项目安装 `msw@2` 开发依赖。以下 Node 示例使用支持 JSON 导入的 TypeScript ESM 环境，启用 `resolveJsonModule`。无需启动 HTTP Mock。

```ts
import { setupServer } from 'msw/node';
import { handlersFor, reset } from './.evidence/delivery/development/mock/msw/handlers';
import scenarios from './.evidence/delivery/development/mock/scenarios.json' with { type: 'json' };

const baseUrl = 'http://127.0.0.1:4010';
const flowId = 'direct-order';
const handlers = handlersFor({ scenarios, baseUrl, flowId, session: 'demo' });
const server = setupServer(...handlers);
server.listen({ onUnhandledRequest: 'error' });
try {
  const step = scenarios.data.flows.find((f) => f.flowId === flowId)!.steps[0]!;
  const res = await fetch(`${baseUrl}/commodity-orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': 'order-1',
      'X-Evidence-Role': step.roleRef!,
    },
    body: JSON.stringify(step.request.body),
  });
  console.log(res.status, res.headers.get('X-Evidence-Mock'), await res.json());
  reset(handlers);
} finally {
  server.close();
}
```

浏览器项目自行运行 `pnpm exec msw init public --save`（按项目调整静态目录），从 `msw/browser` 导入 `setupWorker`。用同一组处理器创建 `const worker = setupWorker(...handlers)`，在首次请求前 `await worker.start()`，结束时 `worker.stop()`。仅在开发环境注册。工厂只处理指定 API 地址范围内的请求。`reset(handlers, 'demo')` 可重置指定会话。

### 比较两种回放结果

先在 `mock/scenarios.json` 的 `data.flows` 中确认流程，查看 `data.unsupported` 列出的原因和步骤来源。HTTP 切换流程时，按 `Ctrl+C` 停止服务，替换 `--flow` 后重新启动，同时替换 Bash 中的 `flow`，重新执行签约请求。MSW 修改 `flowId` 后重新创建处理器。

- 在 `direct-order__neg__sign__input-forbidden-field-total_amount_minor` 中，第一步请求包含禁填的总价。两种入口均应返回 `422`、`input.forbiddenField` 和 `errors[0].pointer` 值 `/total_amount_minor`。换回 `direct-order` 后任意改数量或跳步只会得到开发诊断，会话不会前进。
- 其他流程须按前置顺序发送各步请求。`order-from-quotation` 先询价、报价，再沿签约链接提交 12 件 × 1,250 分，总价为 15,000 分。`direct-order__neg__bill__state-duplicate-singleton` 完成首次请款后再次请款，返回 `409` 和 `state.conflict`。

切换到真实服务时，停止 Mock 或关闭拦截，移除开发请求头，使用测试部署的地址和授权方式。用 Bruno 和 [Evidence HTTP 验收](../how-to/ci-gates) 核对服务，页面测试留在产品仓库。

## 重点推荐学习路线

1. **第 1 站：`commodity-rfp`** — 先看懂 `Context`、`Contract` 和 `Request` / `Confirmation` 成对结构。对比直签与报价签约，核对两条路径提交的条款和各自的前置条件，再查看总价的 CEL 派生与 HTTP 422 拒收。
2. **第 2 站：`performance-agreement`** — 以 CRM 销售考核为例，跟踪一份签约凭证如何同时核销季度和年度 KPI、如何归档两份指标确认，以及为什么复核前不能锁账（`rule.review-before-lock` / HTTP 409）。
3. **第 3 站：`video-vip-membership`** — 在该模型根目录运行命令，查看 `plays_role` 与能力输出（`capability-output`）。
   ```sh
   evidence story --flow purchase-and-activate
   ```
   在输出的第 1、2 步可以看到 `个人会员（订阅用户）` 与 `续费订户（订阅用户）`；第 7、12 步可以看到 `自动代扣确认（扮演：充值确认）` 同时闭合对应期次的《充值申请》，并展示来自支付通道与会员权益计算器的 `capability-output` 字段来源；在桌面画布中也会高亮对应的 `party_link` 与 `roleify_link`。
4. **第 4 站：`freight-dispatch`** — 在桌面端播放 `on-time-settlement` 至第 8 步，对比 `late-settlement` 分支与本地 What-If 异常推演。
5. **第 5 站：`outpatient-dispensing`** — 播放 `insured-pickup`，从药店发药回执倒查医院流转凭证与医保结算回执。核对 120 元药费中，为什么基金承担 80 元后仍需一张 40 元的个人支付回执。
