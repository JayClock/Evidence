---
title: 业务模式库
description: 按业务意图选择履约结构，沿锁定的案例故事核对凭证，并确认适用的金额、期限与权责。
docType: concept
covers:
  - libs/evidence-model-core/src/archetypes/catalog.ts
  - examples.lock.json
---

# 业务模式库

| 概念         | 用途                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 建模原语     | 用上下文划定边界，用角色分配责任，用请求描述待完成事项，用确认记录结果，用规则约束条件或计算。                                |
| 局部履约模式 | 用稳定的 `patternId` 标识可复用的局部结构。例如，询价报价把需求、报价和采纳决定连起来。                                       |
| 业务范式     | 用稳定的 `archetypeId` 标识典型业务主线，可组合多个局部模式。例如，商品询价采购可组合询价报价与报价有效期，再接续签约和验收。 |
| 完整案例     | 独立维护的工作区，包含具体角色、条款、模型和故事，可以回放所列步骤并核对凭证。                                                |

要了解原语如何表示约定与凭证，参见[履约建模法与 `plays_role`](./fulfillment-101)。

## 如何采用候选 {#using-candidates}

匹配根据业务材料返回只读建议。先用 `evidence` 和 `reason` 核对命中依据，再用 `spine`、`roles` 和待确认问题起草。已确认的模型与业务材料优先。只采用有依据的结构，把缺少依据的金额、期限、双方权责和验收结果保留为问题。没有合适候选时仍可按材料起草。工具与字段见 [MCP 工具参考](../reference/mcp-tools)。

**商品采购。** 材料说「先询价再下单」时，可以采用询价报价，追问以报价单价还是签单价格为准，以及谁能接受报价。报价有期限时，确认从哪个事件起算、何时截止和过期如何处理。案例中的 48 小时只适用于那份报价。业务明确说「无需报价，按固定价格直接签约」时，拒绝询价报价，按直接签约起草，并核对最终合同里金额的来源与双方签约权限。

**设备租赁。** 「先询价租设备，按月结算用量，退租检查后退押金」支持询价报价、周期计费与条件退款。确认以哪份记录确定价格、月账期如何划分、用量由谁确认、押金应退多少和哪些情况可扣减。检查由谁负责、以什么记录认定退租验收，仍须核对。材料仅说退租检查时，拒绝第三方核验候选。若已有明确的内部验收责任，沿用模型里的责任分工。这里采用的是可组合的结构，索引暂未收录完整的设备租赁案例。

## 按业务意图查找模式 {#patterns}

每个故事链接都指向 [examples.lock.json](https://github.com/evidence-modeling/Evidence/blob/main/examples.lock.json) 中的完整提交 SHA。链接中的数字是故事报告或端到端旅程的步骤编号。关联只覆盖所列步骤支持的结构。填写自己的条款时，以本项目的材料为准。也可[按案例反查模式](../guide/examples#patterns-by-example)。内置匹配可离线运行，无需下载案例。

### 询价报价 {#request-quote}

先提出需求，再取得报价并决定是否接受。先核对报价与最终合同哪个确定价格，以及报价包含哪些费用。约定直接签约时可略过这条路径。

- 商品询价与订单签约。采购方提出商品和数量，供货方报价并核算整单金额。经报价签约时，再由订单记录承接报价。[`commodity-rfp` · 1–2](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-order-from-quotation-procurement-negotiation)
- 官网改版。客户提出改版范围，工作室交付有价格和交稿安排的报价，客户接受后签约。报价以设计范围为依据。[`network` · 1–3](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-1)

### 直接签约 {#direct-contract}

双方在签约时确认最终条款。核对有权签约的角色和最终价格的来源。须先采纳报价的入口应保留该前置凭证。

- 商品询价与订单签约。直接签约入口提交货号、数量和单价，由合同计算总价。经报价签约是同一案例的另一入口。[`commodity-rfp` · 1](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-direct-order)

### 有效期 {#validity-window}

确认一个承诺在什么时间范围内可被接受。询问起算事件、截止边界及失效后的处理。区分报价有效期、询价答复期限和签约后的履约时限。

- 商品询价与订单签约。询价书和报价单分别从发出时起算，报价单的 48 小时是案例条款。[`commodity-rfp` · 1–2](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-order-from-quotation-procurement-negotiation)
- 房屋装修招标。需求书和设计方案分别计算截止时间，设计报价的价格条款未在这段故事中体现。[`home-renovation` · 1–2](https://github.com/evidence-modeling/example-home-renovation/blob/1228df1161d845fd37ffa6a613bff461f33df078/.evidence/stories/story.md#story-design-bidding)
- 官网改版。报价单按本次约定的有效时长计算截止时间，和拟交稿日期分别记录。[`network` · 2](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-2)

### 分项履约 {#itemized-delivery}

对一份已确认的清单逐项登记成果。确认条目身份、去重方式和部分完成时的处理。

- 研发迭代。认领一份清单后分别登记两条用户故事，最后发起验收评审。适用于同一清单下可逐项查验的成果。[`sprint-delivery` · 2–7](https://github.com/evidence-modeling/example-sprint-delivery/blob/314a7628ae0b1598d76e83f7208aea250c73f425/.evidence/stories/story.md#story-complete-sprint-stories)

### 分阶段履约 {#staged-delivery}

提交并确认阶段成果，再依据前一阶段的凭证决定能否继续。确认哪些验收结果会影响下一阶段，以及未通过时谁负责处理。

- 官网改版。定金到账后提交首稿，定稿后结尾款，尾款到账后交付源文件。各次交接的前置条件由该委托约定。[`network` · 5–17](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-5)

### 异步履约 {#async-fulfillment}

受理请求后再交付结果。确认结果如何关联原请求、谁报告完成、等待或超时如何处理。

- 第三方合规检测。采样交接后发出的检测申请返回 HTTP 202，回调网关随后签发关联同一样品的检测报告。回调与结果链接是此案例的做法。[`lab-testing-commission` · 3–5](https://github.com/evidence-modeling/example-lab-testing-commission/blob/b081b91f107a7866d5b8b78a39550bfb58aa2dfe/.evidence/stories/story.md#story-standard-test-report)

### 周期计费 {#periodic-billing}

按约定账期归集用量或其他计费依据，核算并确认账单。确认账期边界、计量口径、计价规则和出账责任。

- SaaS 用量计费。用两份同账期用量凭证申请出账，再按基础额度和超额档位计价。额度和各档单价来自该订阅约定。[`saas-usage-billing` · 2–7](https://github.com/evidence-modeling/example-saas-usage-billing/blob/7980deffa58be3d91ce9dbe10587741452e0d23e/.evidence/stories/story.md#story-within-quota-and-overage-paid)

### 条件退款 {#conditional-refund}

根据约定的条件与原支付记录确认应退金额、扣减和退款责任。确认以什么事实触发退款，以及谁能确认扣减和退款完成。

- 场地预约。退改申请引用押金回执，场地方按取消时间对应的档位核算应退押金。该档位仅适用于该场地预约。[`venue-booking-cancellation` · 3–5](https://github.com/evidence-modeling/example-venue-booking-cancellation/blob/75002c49ebd375271cf2c4def855a2aedb7427e2/.evidence/stories/story.md#story-half-charge-at-24h)
- 专栏订阅。断更下架后，读者按原订阅到账记录申请退款，平台确认退还。读者退款和作者违约金分别依据各自的合同。[`column-subscription` · 1–2](https://github.com/evidence-modeling/example-column-subscription/blob/b8813403f873013f179cf00379eea28c7e3cc94f/.evidence/stories/story.md#story-reader-discontinued-refund)

### 第三方核验 {#third-party-verification}

将外部机构出具的材料用于明确的业务决定。确认谁有权出具凭证、双方如何核验以及后续什么决定依赖该凭证。仅有内部检查时，沿用内部角色。

- 保险理赔。核赔员归档独立机构的定损单，核对事故编号，再用于后续核赔审查。定损依据与赔付决定由不同环节确认。[`insurance-claim` · 6–7](https://github.com/evidence-modeling/example-insurance-claim/blob/88a088ed3f6a5aa518140771ecf50ebdac3865ed/.evidence/stories/story.md#story-approved-claim-payout)

### 跨合同引用 {#cross-contract-reference}

在一份合同中引用另一份合同的原始凭证。确认凭证的归属、引用权限、允许的用途和缺少有效凭证时的处理。

- 货运调度。运费结算单依据托运合同下的卸货和签收回执签发。按时送达是此段故事的条件，逾期扣款依对应的结算条款。[`freight-dispatch` · 1](https://github.com/evidence-modeling/example-freight-dispatch/blob/6fff7727de63a16739bd91760c2931d8d57b69bf/.evidence/stories/story.md#story-on-time-settlement)
