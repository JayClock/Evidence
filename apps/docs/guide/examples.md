---
title: 分级案例与工作流
description: 按业务领域与工程工作流浏览案例，从入门建模到契约演进、异步回调和分服务验收。
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - tools/examples/fetch.mjs
---

# 分级案例与工作流

14 个业务案例和两个工程工作流各有独立的 GitHub 仓库。点击下表中的案例，通过 **Code → Download ZIP** 下载解压或用 `git clone` 克隆。在桌面端打开包含 `.evidence/` 的目录即可。订单演进的 `v1` 和 `v2` 位于同一仓库，可以分别打开。

运行 CLI 演示和参考服务时，先完成[源码环境准备](./installation)，在 Evidence 根目录运行 `pnpm examples:fetch`。命令会按 [examples.lock.json](https://github.com/evidence-modeling/Evidence/blob/main/examples.lock.json) 记录的提交将各仓库检出到本地 `examples/`。只需一个案例时，运行 `pnpm examples:fetch commodity-rfp` 或 `pnpm examples:fetch workflows/order-evolution`。

## 业务领域案例

| 梯度                                | 案例名称                                                                                                                      | 核心建模模式与关键验证点                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**                       | [`commodity-rfp`](https://github.com/evidence-modeling/example-commodity-rfp)（商品询价与订单签约）                           | 经报价签约与直接签约两条入口共用订单合同；CEL 核算总额；HTTP 422 拒收客户端覆盖总价；第三方占位凭证。                                                                                                                                                                                                               |
| **L2 · 时间窗**                     | [`venue-booking-cancellation`](https://github.com/evidence-modeling/example-venue-booking-cancellation)（场地预订与阶梯退改） | 按 72 / 24 小时阶梯退押金，已核销拒绝取消，超售后升级并赔付差价。                                                                                                                                                                                                                                                   |
| **L2 · 一对多**                     | [`sprint-delivery`](https://github.com/evidence-modeling/example-sprint-delivery)（研发敏捷迭代交付）                         | 一次认领迭代清单后，逐条登记多个用户故事确认，完成规则按清单编号去重与迭代窗口汇总校验。                                                                                                                                                                                                                            |
| **L2 · 多对一**                     | [`performance-agreement`](https://github.com/evidence-modeling/example-performance-agreement)（销售绩效协议）                 | 一份大客户签约凭证同时核销年度与季度销售 KPI；缺少经理复核回执时，锁账请求预期返回 HTTP 409。                                                                                                                                                                                                                       |
| **L2 · 规则反例**                   | [`network`](https://github.com/evidence-modeling/example-network)（官网改版设计与源文件交付）                                 | 沿 17 步旅程核对定金、定稿和尾款的前置条件，以及两轮免费大改的次数限制。                                                                                                                                                                                                                                            |
| **L2 · 周期计费**                   | [`saas-usage-billing`](https://github.com/evidence-modeling/example-saas-usage-billing)（SaaS 周期用量计费）                  | 多笔用量按账期核销，超额分档计价，欠费冻结与补缴恢复。                                                                                                                                                                                                                                                              |
| **L3 · 凭证核验**                   | [`insurance-claim`](https://github.com/evidence-modeling/example-insurance-claim)（保险理赔与复议）                           | 核对报案、定损与费用票据，按免赔额、比例和上限赔付，支持拒赔后补件复议。                                                                                                                                                                                                                                            |
| **L3 · 多协议出版协作与凭证角色化** | [`column-subscription`](https://github.com/evidence-modeling/example-column-subscription)（内容专栏订阅与多协议出版协作）     | 通过 `plays_role` 统一接入第三方代付与预付费账户双支付渠道；覆盖 `pre_contract` 立项提案门槛、作者创作与跨合同版税抵扣结算、编辑目标驳回重提与周度进度溯源、24 小时超时门禁以及断更退款与作者违约赔付递归边界。                                                                                                     |
| **L3 · 共享标的与角色扮演**         | [`video-vip-membership`](https://github.com/evidence-modeling/example-video-vip-membership)（在线视频会员订阅与自动续费）     | 会员服务与自动续费两份协议共享套餐标的物；同一「订阅用户」通过 `Party → role.party` 担任不同协议角色；《自动代扣确认》通过 `Evidence → role.evidence` 在不拆虚拟步骤的前提下扮演《充值确认》；通过 `role.domain`/`third_party` 声明权益计算器与支付通道 `capability-output`；含首期/次期续费与冷静期 422 退款分支。 |
| **L3 · 跨协议结算**                 | [`freight-dispatch`](https://github.com/evidence-modeling/example-freight-dispatch)（三方货运调度与托运履约）                 | 结算合同直接引用托运合同的卸货与签收回执；对比提前 8 小时送达（85,000 分）与逾期 26 小时扣款（80,000 分）。                                                                                                                                                                                                         |
| **L3 · 多渠道协商**                 | [`multi-channel-retail`](https://github.com/evidence-modeling/example-multi-channel-retail)（多渠道零售）                     | 购物车选择多件商品并核算组合价；企业买家两轮协商后接受终版报价。两条渠道共用采购订单合同，验收检查不得覆盖议定金额。                                                                                                                                                                                                |
| **L3 · 领域自治与跨上下文**         | [`home-renovation`](https://github.com/evidence-modeling/example-home-renovation)（房屋装修招标与施工履约）                   | 从房产 URI 发起设计招标，再按中选方案签约与验收，核对写入归属与整树 ETag。                                                                                                                                                                                                                                          |
| **L3 · 异步检测**                   | [`lab-testing-commission`](https://github.com/evidence-modeling/example-lab-testing-commission)（第三方合规检测委托）         | 资质与采样交接门槛、第三方回调与结果轮询、引用原样品复检。                                                                                                                                                                                                                                                          |
| **L4 · 四方协作与医保结算**         | [`outpatient-dispensing`](https://github.com/evidence-modeling/example-outpatient-dispensing)（门诊处方外配与医保结算）       | 跨三份约定追溯外配处方，核对院内审方与药店复核，以医保结算回执作为费用分担凭证，结清个人应付部分后发药。                                                                                                                                                                                                            |

<script setup>
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

## 专栏订阅的四个业务问题 {#subscription}

打开 `examples/column-subscription`，按问题选择演示。新增云桥支付使用独立副本，其余三个专题使用原始示例。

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

- [起草练习场](https://github.com/evidence-modeling/example-ingestion-playground)：用公开合同、服务蓝图和口头需求演练渐进起草。
- [订单契约演进](https://github.com/evidence-modeling/example-order-evolution)：用 `pnpm example:order-evolution:diff` 查看契约变更，用 `pnpm example:order-evolution:accept` 跑回归与增量双门禁。
- [分服务验收](https://github.com/evidence-modeling/example-freight-dispatch)：用 `pnpm example:freight-dispatch:accept-scoped` 把托运依赖映射到 HTTP 测试替身，只验收结算。
- [跨语言验收](https://github.com/evidence-modeling/example-commodity-rfp)：用 `pnpm example:commodity-rfp:accept-python` 对 Python 标准库后端运行同一套验收。

## 快速验证全部案例

在仓库根目录执行：

```sh
pnpm examples:fetch
pnpm examples:fetch --check
pnpm nx build cli
pnpm examples:verify
```

`examples:verify` 会依次校验：

1. 所有案例的中英文业务命名规范与履约动作声明；
2. 每个案例 `README.md` 中的作用域 `check`、指定 `--flow` 的 `story` 以及 `export --verify`；
3. `.evidence/stories/story.md` 与当前模型是否完全一致；
4. 所有 OpenAPI 3.1 与 HTTP 验收产物是否逐字节同步；
5. 起草素材非空、订单 `v1` / `v2` 工作区完整且契约 diff 可运行。

## 重点推荐学习路线

1. **第 1 站：`commodity-rfp`** — 先看懂 `Context`、`Contract` 和 `Request` / `Confirmation` 成对结构。对比直签与报价签约，核对两条路径提交的条款和各自的前置条件，再查看总价的 CEL 派生与 HTTP 422 拒收。
2. **第 2 站：`performance-agreement`** — 以 CRM 销售考核为例，跟踪一份签约凭证如何同时核销季度和年度 KPI、如何归档两份指标确认，以及为什么复核前不能锁账（`rule.review-before-lock` / HTTP 409）。
3. **第 3 站：`video-vip-membership`** — 重点观察 `plays_role` 与能力输出（`capability-output`）的完整表现：
   ```sh
   pnpm evidence story --workspace examples/video-vip-membership --flow purchase-and-activate
   ```
   在输出的第 1、2 步可以看到 `个人会员（订阅用户）` 与 `续费订户（订阅用户）`；第 7、12 步可以看到 `自动代扣确认（扮演：充值确认）` 同时闭合对应期次的《充值申请》，并展示来自支付通道与会员权益计算器的 `capability-output` 字段来源；在桌面画布中也会高亮对应的 `party_link` 与 `roleify_link`。
4. **第 4 站：`freight-dispatch`** — 在桌面端播放 `on-time-settlement` 至第 8 步，对比 `late-settlement` 分支与本地 What-If 异常推演。
5. **第 5 站：`outpatient-dispensing`** — 播放 `insured-pickup`，从药店发药回执倒查医院流转凭证与医保结算回执。核对 120 元药费中，为什么基金承担 80 元后仍需一张 40 元的个人支付回执。
