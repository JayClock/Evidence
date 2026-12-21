# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **企业用量订阅**
  - 聚合基础额度与两档超额费并完成缴费 \(within\-quota\-and\-overage\-paid\)
    - 欠费冻结，原账单补缴后恢复 \(delinquent\-suspend\-and\-restore\) ← within\-quota\-and\-overage\-paid\#charge

## 企业用量订阅

<a id="story-delinquent-suspend-and-restore"></a>

### 欠费冻结，原账单补缴后恢复

**业务目标**：逐步核对欠费冻结，原账单补缴后恢复中的单据流转、经办责任与履约依据。

#### 1. 计费服务方发起《欠费冻结通知》

2026年10月1日 12:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`branch-relation.request.suspension-request.usage-paymentRequestSuspension`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-payment~1compensations~1suspension/post) · `ev:compensate-suspension`


付款窗口已过且未到账，进入欠费冻结。

##### 欠费冻结通知

- 发起时间：2026年10月1日 12:00 UTC
- 截止时间：2026年10月2日 12:00 UTC（按「欠费冻结通知的办理时限」自动核算）

> **协同待办**：待订阅客户于2026年10月2日 12:00 UTC前接续订阅冻结回执。

#### 2. 订阅客户确认《订阅冻结回执》

2026年10月1日 13:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`confirmConfirmationSuspension`](../delivery/release/openapi.json#/paths/~1suspension-requests~1%7BsuspensionRequestId%7D~1confirmation/post) · `ev:confirm-suspension`

- **承接第 1 步**：计费服务方发起《欠费冻结通知》

登记冻结回执，此时拒绝新额度申请。

##### 订阅冻结回执

- 确认时间：2026年10月1日 13:00 UTC

#### 3. 订阅客户发起《补缴申请》

2026年10月2日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`requestRequestArrears`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1arrears/post) · `ev:request-arrears`

- **承接第 1 步**：计费服务方发起《欠费冻结通知》

客户补缴原账单未付的 400 分。

##### 补缴申请

- 发起时间：2026年10月2日 09:00 UTC
- 截止时间：2026年10月3日 09:00 UTC（按「补缴申请的办理时限」自动核算）

> **协同待办**：待计费服务方于2026年10月3日 09:00 UTC前接续补缴到账回执、订阅恢复回执。

#### 4. 计费服务方确认《补缴到账回执》

2026年10月2日 10:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`confirmConfirmationArrears`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1arrears~1confirmation~1arrears/post) · `ev:confirm-arrears`

- **承接第 3 步**：订阅客户发起《补缴申请》

计费服务确认补缴到账。

##### 补缴到账回执

- 确认时间：2026年10月2日 10:00 UTC
- 补缴金额（分）：400（按「冻结不改变原账单，补缴金额沿用原账单」自动核算）

> **协同待办**：待计费服务方接续订阅恢复回执。

#### 5. 计费服务方确认《订阅恢复回执》

2026年10月2日 11:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`confirmConfirmationRestoration`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1arrears~1confirmation~1restoration/post) · `ev:confirm-restoration`

- **承接第 4 步**：计费服务方确认《补缴到账回执》

计费服务签发恢复回执。

##### 订阅恢复回执

- 确认时间：2026年10月2日 11:00 UTC

> **协同待办**：待订阅客户接续额度申请。

#### 6. 订阅客户发起《额度申请》

2026年10月3日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`requestRequestUsageGrant`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-grants/post) · `ev:request-usage-grant`

- **承接第 5 步**：计费服务方确认《订阅恢复回执》

订阅恢复后，客户可以为下一个账期申请新额度。

##### 额度申请

- 申请用量：40
- 发起时间：2026年10月3日 09:00 UTC
- 用量账期：2026\-10
- 截止时间：2026年10月4日 09:00 UTC（按「额度申请的办理时限」自动核算）

> **协同待办**：待计费服务方于2026年10月4日 09:00 UTC前接续用量凭证。

<a id="story-within-quota-and-overage-paid"></a>

### 聚合基础额度与两档超额费并完成缴费

**业务目标**：逐步核对聚合基础额度与两档超额费并完成缴费中的单据流转、经办责任与履约依据。

#### 1. 订阅客户签署《企业用量订阅》

2026年9月1日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`signContractApiSubscription`](../delivery/release/openapi.json#/paths/~1api-subscriptions/post) · `ev:sign-api-subscription`

企业客户签订 API 套餐：每期含 100 单位，可按阶梯购买超额用量，硬上限为 500。

##### 企业用量订阅

- 账期基础额度：100
- 账期用量硬上限：500
- 套餐编码：api\-standard
- 签订时间：2026年9月1日 09:00 UTC
- 超额首档单价（分）：2（由套餐计费计算器的「读取订阅套餐阶梯费率」提供）
- 超额次档单价（分）：4（由套餐计费计算器的「读取订阅套餐阶梯费率」提供）

> **协同待办**：待订阅客户接续额度申请、账期结算申请。

#### 2. 订阅客户发起《额度申请》

2026年9月2日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`requestRequestUsageGrant`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-grants/post) · `ev:request-usage-grant`

- **承接第 1 步**：订阅客户签署《企业用量订阅》

申请 80 单位，仍在基础额度内。

##### 额度申请

- 申请用量：80
- 发起时间：2026年9月2日 09:00 UTC
- 用量账期：2026\-09
- 截止时间：2026年9月3日 09:00 UTC（按「额度申请的办理时限」自动核算）

> **协同待办**：待计费服务方于2026年9月3日 09:00 UTC前接续用量凭证。

#### 3. 计费服务方确认《用量凭证》

2026年9月2日 10:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`confirmConfirmationUsage`](../delivery/release/openapi.json#/paths/~1usage-grants~1%7BusageGrantId%7D~1confirmation/post) · `ev:confirm-usage`

- **承接第 2 步**：订阅客户发起《额度申请》

登记第一笔 80 单位用量凭证。

##### 用量凭证

- 实际消耗单位：80
- 确认时间：2026年9月2日 10:00 UTC
- 用量账期：2026\-09

> **协同待办**：待订阅客户接续额度申请、账期结算申请。

#### 4. 订阅客户发起《额度申请》

2026年9月4日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`requestRequestUsageGrant`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-grants/post) · `ev:request-usage-grant`

- **承接第 1 步**：订阅客户签署《企业用量订阅》
- **承接第 3 步**：计费服务方确认《用量凭证》

同账期再申请 170 单位。

##### 额度申请

- 申请用量：170
- 发起时间：2026年9月4日 09:00 UTC
- 用量账期：2026\-09
- 截止时间：2026年9月5日 09:00 UTC（按「额度申请的办理时限」自动核算）

> **协同待办**：待计费服务方于2026年9月5日 09:00 UTC前接续用量凭证。

#### 5. 计费服务方确认《用量凭证》

2026年9月4日 10:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`confirmConfirmationUsage`](../delivery/release/openapi.json#/paths/~1usage-grants~1%7BusageGrantId%7D~1confirmation/post) · `ev:confirm-usage`

- **承接第 4 步**：订阅客户发起《额度申请》

登记第二笔用量，累计 250。

##### 用量凭证

- 实际消耗单位：170
- 确认时间：2026年9月4日 10:00 UTC
- 用量账期：2026\-09

> **协同待办**：待订阅客户接续账期结算申请。

#### 6. 订阅客户发起《账期结算申请》

2026年9月30日 09:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`requestRequestBilling`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1billings/post) · `ev:request-billing`

- **承接第 1 步**：订阅客户签署《企业用量订阅》
- **承接第 3 步**：计费服务方确认《用量凭证》
- **承接第 5 步**：计费服务方确认《用量凭证》

归集两份同账期凭证并申请出账。

##### 账期结算申请

- 发起时间：2026年9月30日 09:00 UTC
- 用量账期：2026\-09
- 截止时间：2026年10月1日 09:00 UTC（按「账期结算申请的办理时限」自动核算）

> **协同待办**：待计费服务方于2026年10月1日 09:00 UTC前接续用量账单。

#### 7. 计费服务方确认《用量账单》

2026年9月30日 10:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`confirmConfirmationStatement`](../delivery/release/openapi.json#/paths/~1billings~1%7BbillingId%7D~1confirmation/post) · `ev:confirm-statement`

- **承接第 6 步**：订阅客户发起《账期结算申请》

基础抵扣 100，超额 150；前 100 单位每单位 2 分，其余 50 单位每单位 4 分。

##### 用量账单

- 确认时间：2026年9月30日 10:00 UTC
- 超额费用（分）：400（按「超额前 100 单位按首档，余量按次档计费」自动核算）
- 超出基础额度的用量：150（按「扣减基础包用量，不足时超额计零」自动核算）
- 已核销的实际用量：250（按「只累计本账期的用量凭证」自动核算）

> **协同待办**：待计费服务方接续账单付款申请。

#### 8. 计费服务方发起《账单付款申请》

2026年9月30日 11:00 UTC · 计费服务方（接口服务商） → 订阅客户（企业客户）

[`requestRequestUsagePayment`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-payment/post) · `ev:request-usage-payment`

- **承接第 7 步**：计费服务方确认《用量账单》

计费服务方请求在一天内缴清 400 分。

##### 账单付款申请

- 发起时间：2026年9月30日 11:00 UTC
- 截止时间：2026年10月1日 11:00 UTC（按「账单付款申请的办理时限」自动核算）

> **协同待办**：待订阅客户于2026年10月1日 11:00 UTC前接续超额缴费回执。

#### 9. 订阅客户确认《超额缴费回执》

2026年9月30日 12:00 UTC · 订阅客户（企业客户） → 计费服务方（接口服务商）

[`confirmConfirmationUsagePayment`](../delivery/release/openapi.json#/paths/~1api-subscriptions~1%7BcontractId%7D~1usage-payment~1confirmation/post) · `ev:confirm-usage-payment`

- **承接第 8 步**：计费服务方发起《账单付款申请》

客户在期限内缴清超额费用。

##### 超额缴费回执

- 确认时间：2026年9月30日 12:00 UTC
- 实缴超额费用（分）：400（按「确认到账金额等于已出具账单」自动核算）
