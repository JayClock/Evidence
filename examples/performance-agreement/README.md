# 组织内部绩效协议

## 业务背景

在目标考核或 CRM 绩效场景里，管理层关心看板进度与年度/季度指标达成，一线人员关心成果表单要填哪些字段，研发人员则盯着表结构和接口状态——大家各说各话，却很难直接对齐「数据到底如何被引用与核算」。

如果把视角收敛为**「绩效约定 → 凭证记录 → 跨期引用与核销」**，三方就有了同一条主线：业务部门与运营核查组先签署《年度绩效承诺书》锁定全年与季度考核窗口；日常登记的《成果验收确认》（如 `warehouse-handover`）作为不可变凭证，同时关联并核销季度与年度指标考核，归档对应的《季度指标确认》和《年度指标确认》编号；而季度锁账必须引用《季度复核回执》（缺少复核时返回 HTTP 409）。同一份业务事实既支撑了管理层的考核结果核算，也锁定了一线需要记录的凭证字段和研发需要守住的引用约束。

## 核心建模模式

| 年度与季度绩效协议中的参与方 | 权责与凭证                                                             |
| ---------------------------- | ---------------------------------------------------------------------- |
| 业务负责人                   | 签署年度目标，发起年度和季度指标申请，核对送审成果并签发季度复核回执。 |
| 运营核查组                   | 登记已验收成果，申请复核，在复核完成后确认季度锁账。                   |

在 `credit-quarter-and-year` 中，年度与首季度各要求完成一个项目交接。

1. 核查组分别签发年度与季度指标确认，各自记录对应的申请编号。
2. 核查组向 `/performance-agreements/{contractId}/confirmations/achievements` 登记一次 `warehouse-handover`。`request_ids` 指定共同核销的申请，服务端还归档 `quarter_confirmation_id` 和 `annual_confirmation_id`。从任一指标申请都能反查这份成果。
3. 两个完成规则各自核对申请、指标确认、考核窗口，以及不同项目的数量。错挂确认或重复登记的成果不能核销目标。
4. 复核前尝试锁账，预期收到 HTTP 409 和 拒绝规则 `rule.review-before-lock`。负责人随后核对送审成果，出具复核回执，核查组在锁账记录中归档这份回执的编号。

## 产物流转与探索入口

- [完整故事报告](.evidence/stories/story.md) · [OpenAPI 3.1 契约](.evidence/delivery/release/openapi.json) · [HTTP 验收套件](.evidence/acceptance/evidence-acceptance.json)

## 运行案例

先在仓库根目录完成 `pnpm install` 和 `pnpm nx build cli`，然后执行以下三条命令。

```sh
pnpm evidence check --workspace examples/performance-agreement --scope 74f8c0ab-3650-5e30-9442-246de9b6f9d3
pnpm evidence story --workspace examples/performance-agreement --flow credit-quarter-and-year
pnpm evidence export --workspace examples/performance-agreement --verify
```

## 在桌面端体验

打开 `examples/performance-agreement`，按 `Cmd/Ctrl+3` 进入业务流。播放 `credit-quarter-and-year`，从季度和年度两处定位同一成果。选中锁账步骤，对照复核回执，讨论缺少佐证时谁应补签。卡片按当前模型的规则显示，也可以用「和 AI 一起续写异常分支」讨论尚未建模的情况。
