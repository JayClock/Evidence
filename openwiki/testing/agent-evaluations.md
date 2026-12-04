---
type: guide
title: Promptfoo 评测与轨迹回流
description: 说明内置 Pi 的评测环境、四类门禁和从失败反馈重建业务用例的过程。
tags: [promptfoo, evaluation, regression, ablation, langfuse]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-04T09:55:34.768Z
sources:
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-dc38755f6ab4dccb6ba6701c
    resource: repo://libs/evidence-evals/promptfoo/defaults.yaml
  - id: openwiki-source-f96768cfc22de0aed9c2d60e
    resource: repo://libs/evidence-evals/promptfoo/models.yaml
  - id: openwiki-source-2e7b52356935ce5513aea5ed
    resource: repo://libs/evidence-evals/README.md
  - id: openwiki-source-0a586e260354c3327ce2ffd4
    resource: repo://libs/evidence-evals/src/promptfoo/matrixReport.ts
  - id: openwiki-source-c835c1394c40ab91d982be4f
    resource: repo://libs/evidence-evals/src/sync/importFromLangfuse.ts
generated: { by: "codex", at: "2026-12-04T09:55:34.768Z" }
---

# Promptfoo 评测与轨迹回流

`libs/evidence-evals` 用示例模型启动内置 Pi 会话，经内存 MCP transport 执行和桌面同源的建模工具。每个 trial 同时检查工具与模型红线、原生传感器、预算和独立裁判的业务评分。Promptfoo 的 Metadata 可对照分轮工具事件、提交前后模型和最终报告；用 `pnpm evals:view` 检查哪次调用首先偏离了期望。

| 命令 | 要回答的问题 | 读结果的方式 |
| --- | --- | --- |
| `evals:regression` | 已确认的行为还能稳定复现吗？ | 16 个案例各跑三次，对照基线与本次提交的通过率。 |
| `evals:capability` | 探索中的能力在哪个步骤失败？ | 用四个探索案例检查确定性断言和业务裁判的解释。 |
| `evals:ablation` | 删去一段指令会改变哪些业务决定？ | 同一模型比较完整提示和五个删节版本，按场景族核对写入权限、通过率和 token。 |
| `evals:matrix` | 模型或 Pi 升级能稳定通过相同场景吗？ | 20 个建模案例加三个资料注入对照，每个模型各跑三轮；`pass@3` 至少成功一次，`pass^3` 三次均成功。单列执行错误和裁判错误。 |

`pnpm evals:import-traces --tag eval-candidate` 将指定标签或零分的建模轨迹转为草稿，保留已有同名草稿。历史工具顺序写入 `metadata.observed`。维护者补写脱敏业务请求、独立成功条件、初始模型和预期断言，再纳入 capability。重复稳定后才提升至 regression。这样一次撤回可以成为评测调查的入口，而误用的原工具不会自动变成参考答案。

[建模轮次与反馈归属](../agents/turn-observability.md) · [评测运行指南](../../libs/evidence-evals/README.md)
