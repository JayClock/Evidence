# 场地预订与阶梯退改

主办方选中一个场地档期，库存分配器先占位并返回编号。签约后缴纳押金；预约时到场核销，也可提前取消。这里的目录是 `domain`，占位是预订合同调用的能力（`role.availability-allocator`），双方不直接改库存。

## 看哪些规则

退改金额由服务端派生：距预约 **至少 72 小时** 不扣、**至少 24 小时但不足 72 小时** 扣一半，不足 24 小时或未到场全扣。`free-cancel-before-72h` 与 `half-charge-at-24h` 正好卡在两条边界；`late-cancel-within-24h`、`no-show` 分别覆盖临近取消和未到场。

`oversell-upgrade-compensation` 从未按时交付的核销申请分叉，场地方换到可用档期，承担 200 元差价。黑盒反例拒绝已核销的订单退改（HTTP 409）和客户端覆盖服务端退款额（HTTP 422）。

[故事报告](.evidence/stories/story.md) · [OpenAPI 3.1](.evidence/delivery/release/openapi.json) · [HTTP 验收套件](.evidence/acceptance/evidence-acceptance.json)

## 运行案例

在仓库根目录运行 `pnpm install` 和 `pnpm nx build cli` 后执行：

```sh
pnpm evidence check --workspace examples/venue-booking-cancellation --scope 64124c83-d61a-5260-a54f-b5196d34bb8d
pnpm evidence story --workspace examples/venue-booking-cancellation --flow free-cancel-before-72h
pnpm evidence export --workspace examples/venue-booking-cancellation --verify
```

在桌面端打开本工作区，按 `Cmd/Ctrl+3` 进入业务流。回放 `standard-check-in` 后在「场地核销申请」使用 What-If 模拟超时，再切到 `oversell-upgrade-compensation` 核对差价回执。
