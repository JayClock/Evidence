# SaaS 周期用量计费

企业订阅 API 套餐，签约时锁定两档费率。每个账期先走额度申请，再凭计量回执核销用量。月底账单只累计当期凭证；不同账期不混算。

## 看哪些规则

`within-quota-and-overage-paid` 登记 80 和 170 两笔用量。基础包抵扣 100 单位，超额 150 单位按前 100 单位每单位 2 分、余下 50 单位每单位 4 分，服务端派生费用 400 分。

`delinquent-suspend-and-restore` 模拟账单逾期：冻结通知发出后拒绝新增额度申请；客户按原账单补缴，到账后恢复。验收反例包括同账期超过硬上限、冻结期间申请额度（HTTP 409）和覆盖账单派生金额（HTTP 422）。

[故事报告](.evidence/stories/story.md) · [OpenAPI 3.1](.evidence/delivery/release/openapi.json) · [HTTP 验收套件](.evidence/acceptance/evidence-acceptance.json)

## 运行案例

在仓库根目录运行 `pnpm install` 和 `pnpm nx build cli` 后执行：

```sh
pnpm evidence check --workspace examples/saas-usage-billing --scope d66edb68-d7ae-58c3-aed4-59ffab2ceba1
pnpm evidence story --workspace examples/saas-usage-billing --flow within-quota-and-overage-paid
pnpm evidence export --workspace examples/saas-usage-billing --verify
```

在桌面端打开本工作区，按 `Cmd/Ctrl+3` 进入业务流。回放 `within-quota-and-overage-paid`，展开两笔用量到同一账单的证据链。在「账单付款申请」通过 What-If 模拟到期未支付，再切到欠费分支查看补缴和恢复。
