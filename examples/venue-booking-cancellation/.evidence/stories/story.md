# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **场地预订合同**
  - 提前 72 小时取消，退还全部押金 \(free\-cancel\-before\-72h\)
  - 提前 24 小时取消，扣除一半押金 \(half\-charge\-at\-24h\)
  - 比照已完成预订，临近预约取消另一笔预订 \(late\-cancel\-within\-24h\)
  - 预约时点后未到场，押金全扣 \(no\-show\)
  - 按约定档期到场核销 \(standard\-check\-in\)
    - 超售未按时交付，免费升级并赔付差价 \(oversell\-upgrade\-compensation\) ← standard\-check\-in\#visit

## 场地预订合同

<a id="story-free-cancel-before-72h"></a>

### 提前 72 小时取消，退还全部押金

**业务目标**：逐步核对提前 72 小时取消，退还全部押金中的单据流转、经办责任与履约依据。

#### 1. 预订人签署《场地预订合同》

2026年9月1日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-main\-6
- 预约使用时间：2026年9月6日 09:00 UTC
- 签订时间：2026年9月1日 09:00 UTC
- 占位编号：hold\-main\-6（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 2. 场地方发起《押金支付申请》

2026年9月1日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 1 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月1日 10:00 UTC
- 截止时间：2026年9月2日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月2日 10:00 UTC前接续押金到账回执。

#### 3. 预订人确认《押金到账回执》

2026年9月1日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 2 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月1日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续预订退改申请。

#### 4. 预订人发起《预订退改申请》

2026年9月3日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post) · `ev:request-cancellation`

- **承接第 3 步**：预订人确认《押金到账回执》

预订人申请退改，引用这笔预订的押金回执。

##### 预订退改申请

- 发起时间：2026年9月3日 09:00 UTC
- 未到场：否
- 截止时间：2026年9月4日 09:00 UTC（按「预订退改申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月4日 09:00 UTC前接续退改结算凭证。

#### 5. 场地方确认《退改结算凭证》

2026年9月3日 09:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post) · `ev:confirm-cancellation`

- **承接第 4 步**：预订人发起《预订退改申请》

场地方按取消时间对应的档位核算扣款和退款。

##### 退改结算凭证

- 确认时间：2026年9月3日 09:00 UTC
- 退改扣款（分）：0（按「距预约至少 72 小时不扣款，至少 24 小时扣半，其余或未到场全扣」自动核算）
- 退回押金（分）：80000（按「押金减去退改扣款后退回」自动核算）

<a id="story-half-charge-at-24h"></a>

### 提前 24 小时取消，扣除一半押金

**业务目标**：逐步核对提前 24 小时取消，扣除一半押金中的单据流转、经办责任与履约依据。

#### 1. 预订人签署《场地预订合同》

2026年9月1日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-main\-6
- 预约使用时间：2026年9月6日 09:00 UTC
- 签订时间：2026年9月1日 09:00 UTC
- 占位编号：hold\-main\-6（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 2. 场地方发起《押金支付申请》

2026年9月1日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 1 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月1日 10:00 UTC
- 截止时间：2026年9月2日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月2日 10:00 UTC前接续押金到账回执。

#### 3. 预订人确认《押金到账回执》

2026年9月1日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 2 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月1日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续预订退改申请。

#### 4. 预订人发起《预订退改申请》

2026年9月5日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post) · `ev:request-cancellation`

- **承接第 3 步**：预订人确认《押金到账回执》

预订人申请退改，引用这笔预订的押金回执。

##### 预订退改申请

- 发起时间：2026年9月5日 09:00 UTC
- 未到场：否
- 截止时间：2026年9月6日 09:00 UTC（按「预订退改申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月6日 09:00 UTC前接续退改结算凭证。

#### 5. 场地方确认《退改结算凭证》

2026年9月5日 09:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post) · `ev:confirm-cancellation`

- **承接第 4 步**：预订人发起《预订退改申请》

场地方按取消时间对应的档位核算扣款和退款。

##### 退改结算凭证

- 确认时间：2026年9月5日 09:00 UTC
- 退改扣款（分）：40000（按「距预约至少 72 小时不扣款，至少 24 小时扣半，其余或未到场全扣」自动核算）
- 退回押金（分）：40000（按「押金减去退改扣款后退回」自动核算）

<a id="story-late-cancel-within-24h"></a>

### 比照已完成预订，临近预约取消另一笔预订

**业务目标**：逐步核对比照已完成预订，临近预约取消另一笔预订中的单据流转、经办责任与履约依据。

#### 1. 预订人签署《场地预订合同》

2026年9月1日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-prior\-2
- 预约使用时间：2026年9月2日 09:00 UTC
- 签订时间：2026年9月1日 09:00 UTC
- 占位编号：hold\-prior\-2（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 2. 场地方发起《押金支付申请》

2026年9月1日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 1 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月1日 10:00 UTC
- 截止时间：2026年9月2日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月2日 10:00 UTC前接续押金到账回执。

#### 3. 预订人确认《押金到账回执》

2026年9月1日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 2 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月1日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续场地核销申请。

#### 4. 预订人发起《场地核销申请》

2026年9月2日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCheckIn`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post) · `ev:request-check-in`

- **承接第 3 步**：预订人确认《押金到账回执》

预订人按约定时间到场，申请核销。

##### 场地核销申请

- 发起时间：2026年9月2日 09:00 UTC
- 截止时间：2026年9月2日 11:00 UTC（按「场地核销申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月2日 11:00 UTC前接续到场核销回执。

#### 5. 场地方确认《到场核销回执》

2026年9月2日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCheckIn`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post) · `ev:confirm-check-in`

- **承接第 4 步**：预订人发起《场地核销申请》

场地方交付场地并核销到场。

##### 到场核销回执

- 确认时间：2026年9月2日 10:00 UTC

#### 6. 预订人签署《场地预订合同》

2026年9月3日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-main\-6
- 预约使用时间：2026年9月6日 09:00 UTC
- 签订时间：2026年9月3日 09:00 UTC
- 占位编号：hold\-main\-6（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 7. 场地方发起《押金支付申请》

2026年9月3日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 6 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月3日 10:00 UTC
- 截止时间：2026年9月4日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月4日 10:00 UTC前接续押金到账回执。

#### 8. 预订人确认《押金到账回执》

2026年9月3日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 7 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月3日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续预订退改申请。

#### 9. 预订人发起《预订退改申请》

2026年9月5日 20:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post) · `ev:request-cancellation`

- **承接第 8 步**：预订人确认《押金到账回执》

预订人申请退改，引用这笔预订的押金回执。

##### 预订退改申请

- 发起时间：2026年9月5日 20:00 UTC
- 未到场：否
- 截止时间：2026年9月6日 20:00 UTC（按「预订退改申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月6日 20:00 UTC前接续退改结算凭证。

#### 10. 场地方确认《退改结算凭证》

2026年9月5日 20:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post) · `ev:confirm-cancellation`

- **承接第 9 步**：预订人发起《预订退改申请》

场地方按取消时间对应的档位核算扣款和退款。

##### 退改结算凭证

- 确认时间：2026年9月5日 20:00 UTC
- 退改扣款（分）：80000（按「距预约至少 72 小时不扣款，至少 24 小时扣半，其余或未到场全扣」自动核算）
- 退回押金（分）：0（按「押金减去退改扣款后退回」自动核算）

<a id="story-no-show"></a>

### 预约时点后未到场，押金全扣

**业务目标**：逐步核对预约时点后未到场，押金全扣中的单据流转、经办责任与履约依据。

#### 1. 预订人签署《场地预订合同》

2026年9月1日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-main\-6
- 预约使用时间：2026年9月6日 09:00 UTC
- 签订时间：2026年9月1日 09:00 UTC
- 占位编号：hold\-main\-6（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 2. 场地方发起《押金支付申请》

2026年9月1日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 1 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月1日 10:00 UTC
- 截止时间：2026年9月2日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月2日 10:00 UTC前接续押金到账回执。

#### 3. 预订人确认《押金到账回执》

2026年9月1日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 2 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月1日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续预订退改申请。

#### 4. 预订人发起《预订退改申请》

2026年9月6日 12:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post) · `ev:request-cancellation`

- **承接第 3 步**：预订人确认《押金到账回执》

预约时间已过且未到场，登记未到场结算。

##### 预订退改申请

- 发起时间：2026年9月6日 12:00 UTC
- 未到场：是
- 截止时间：2026年9月7日 12:00 UTC（按「预订退改申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月7日 12:00 UTC前接续退改结算凭证。

#### 5. 场地方确认《退改结算凭证》

2026年9月6日 12:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCancellation`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post) · `ev:confirm-cancellation`

- **承接第 4 步**：预订人发起《预订退改申请》

场地方按取消时间对应的档位核算扣款和退款。

##### 退改结算凭证

- 确认时间：2026年9月6日 12:00 UTC
- 退改扣款（分）：80000（按「距预约至少 72 小时不扣款，至少 24 小时扣半，其余或未到场全扣」自动核算）
- 退回押金（分）：0（按「押金减去退改扣款后退回」自动核算）

<a id="story-oversell-upgrade-compensation"></a>

### 超售未按时交付，免费升级并赔付差价

**业务目标**：逐步核对超售未按时交付，免费升级并赔付差价中的单据流转、经办责任与履约依据。

#### 1. 预订人发起《超售升级补偿申请》

2026年9月6日 12:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`branch-relation.request.upgrade-request.check-inRequestUpgrade`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post) · `ev:compensate-upgrade`


核销窗口结束仍无可用档期。预订人要求升级：替换档期价为 1000 元。

##### 超售升级补偿申请

- 升级场地价（分）：100000
- 发起时间：2026年9月6日 12:00 UTC
- 截止时间：2026年9月7日 12:00 UTC（按「超售升级补偿申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月7日 12:00 UTC前接续升级与差价赔付回执。

#### 2. 场地方确认《升级与差价赔付回执》

2026年9月6日 13:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationUpgrade`](../delivery/release/openapi.json#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post) · `ev:confirm-upgrade`

- **承接第 1 步**：预订人发起《超售升级补偿申请》

场地方提供备用档期并承担 200 元差价。

##### 升级与差价赔付回执

- 替换档期编号：slot\-upgraded
- 确认时间：2026年9月6日 13:00 UTC
- 差价赔付（分）：20000（按「升级价超出原押金的差额由场地方赔付」自动核算）

<a id="story-standard-check-in"></a>

### 按约定档期到场核销

**业务目标**：逐步核对按约定档期到场核销中的单据流转、经办责任与履约依据。

#### 1. 预订人签署《场地预订合同》

2026年9月1日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`signContractVenueBooking`](../delivery/release/openapi.json#/paths/~1venue-bookings/post) · `ev:sign-venue-booking`

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

##### 场地预订合同

- 押金（分）：80000
- 场地档期编号：slot\-main\-6
- 预约使用时间：2026年9月6日 09:00 UTC
- 签订时间：2026年9月1日 09:00 UTC
- 占位编号：hold\-main\-6（由场地库存分配器的「锁定指定档期」提供）

> **协同待办**：待场地方接续押金支付申请。

#### 2. 场地方发起《押金支付申请》

2026年9月1日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`requestRequestDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post) · `ev:request-deposit`

- **承接第 1 步**：预订人签署《场地预订合同》

场地方按合同发出押金支付申请。

##### 押金支付申请

- 发起时间：2026年9月1日 10:00 UTC
- 截止时间：2026年9月2日 10:00 UTC（按「押金支付申请的办理时限」自动核算）

> **协同待办**：待预订人于2026年9月2日 10:00 UTC前接续押金到账回执。

#### 3. 预订人确认《押金到账回执》

2026年9月1日 11:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`confirmConfirmationDeposit`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post) · `ev:confirm-deposit`

- **承接第 2 步**：场地方发起《押金支付申请》

预订人付款并登记 800 元到账回执。

##### 押金到账回执

- 确认时间：2026年9月1日 11:00 UTC
- 实收押金（分）：80000（按「押金到账金额按已签预订合同确认」自动核算）

> **协同待办**：待预订人接续场地核销申请。

#### 4. 预订人发起《场地核销申请》

2026年9月6日 09:00 UTC · 预订人（活动主办方） → 场地方（场地运营商）

[`requestRequestCheckIn`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post) · `ev:request-check-in`

- **承接第 3 步**：预订人确认《押金到账回执》

预订人按约定时间到场，申请核销。

##### 场地核销申请

- 发起时间：2026年9月6日 09:00 UTC
- 截止时间：2026年9月6日 11:00 UTC（按「场地核销申请的办理时限」自动核算）

> **协同待办**：待场地方于2026年9月6日 11:00 UTC前接续到场核销回执。

#### 5. 场地方确认《到场核销回执》

2026年9月6日 10:00 UTC · 场地方（场地运营商） → 预订人（活动主办方）

[`confirmConfirmationCheckIn`](../delivery/release/openapi.json#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post) · `ev:confirm-check-in`

- **承接第 4 步**：预订人发起《场地核销申请》

场地方交付场地并核销到场。

##### 到场核销回执

- 确认时间：2026年9月6日 10:00 UTC
