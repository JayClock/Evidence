# 组织内部绩效协议

同一个项目交接成果，怎样同时计入季度和年度考核，还能查明季度是谁核准锁账的？本例按已验收项目数考核。业务部门将一个年度交接目标排入第一季度，运营核查组把同一份验收凭证关联到两个指标。

| 年度与季度绩效协议中的参与方 | 权责与凭证 |
| --- | --- |
| 业务负责人 | 签署年度目标，发起年度和季度指标申请，核对送审成果并签发季度复核回执。 |
| 运营核查组 | 登记已验收成果，申请复核，在复核完成后确认季度锁账。 |

## 故事演练

在 `credit-quarter-and-year` 中，年度与首季度各要求完成一个项目交接。

1. 核查组向 `/achievements` 登记一次 `warehouse-handover`，`request_ids` 包含季度和年度两个申请编号。
2. 两个完成规则分别筛选本考核窗口内关联本指标的成果，核对数量及成果编号的唯一性。从两个指标都能反查同一份原始凭证。
3. 复核前尝试锁账，预期收到 HTTP 409 和 `REVIEW_REQUIRED`。负责人随后核对送审成果，出具复核回执，核查组在锁账记录中归档这份回执的编号。

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/performance-agreement --scope context.performance-contract
pnpm evidence story --workspace examples/performance-agreement --flow credit-quarter-and-year --no-ai
pnpm evidence export --workspace examples/performance-agreement --verify
```

建模参考见 [《8X Flow（下）· 多于一个例子》](https://time.geekbang.org/column/article/404292) 和 [8X Flow 案例图](https://github.com/behring/8x-flow-diagram)。
