# 组织内部绩效协议

同一个项目交接成果，怎样同时计入季度和年度考核，还能查明季度是谁核准锁账的？业务部门将一个年度交接目标排入第一季度。运营核查组分别签认年度和季度指标，再把同一份成果验收确认关联到这两张指标确认。

| 年度与季度绩效协议中的参与方 | 权责与凭证                                                             |
| ---------------------------- | ---------------------------------------------------------------------- |
| 业务负责人                   | 签署年度目标，发起年度和季度指标申请，核对送审成果并签发季度复核回执。 |
| 运营核查组                   | 登记已验收成果，申请复核，在复核完成后确认季度锁账。                   |

## 故事演练

在 `credit-quarter-and-year` 中，年度与首季度各要求完成一个项目交接。

1. 核查组分别签发年度与季度指标确认，各自记录对应的申请编号。
2. 核查组向 `/performance-agreements/{contractId}/confirmations/achievements` 登记一次 `warehouse-handover`。`request_ids` 指定共同核销的申请，服务端还归档 `quarter_confirmation_id` 和 `annual_confirmation_id`。从任一指标申请都能反查这份成果。
3. 两个完成规则各自核对申请、指标确认、考核窗口，以及不同项目的数量。错挂确认或重复登记的成果不能核销目标。
4. 复核前尝试锁账，预期收到 HTTP 409 和 `REVIEW_REQUIRED`。负责人随后核对送审成果，出具复核回执，核查组在锁账记录中归档这份回执的编号。

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/performance-agreement --scope 74f8c0ab-3650-5e30-9442-246de9b6f9d3
pnpm evidence story --workspace examples/performance-agreement --flow credit-quarter-and-year --no-ai
pnpm evidence export --workspace examples/performance-agreement --verify
```

建模参考见 [《8X Flow（下）· 多于一个例子》](https://time.geekbang.org/column/article/404292) 和 [8X Flow 案例图](https://github.com/behring/8x-flow-diagram)。
