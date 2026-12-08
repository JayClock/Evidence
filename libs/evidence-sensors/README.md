# @evidence-poc/evidence-sensors

Node 端跨阶段传感器与门禁引擎（`layer:orchestration`、`platform:node`、`scope:sensors`）。
`createSensorsEngine` 对同一模型输入运行静态一致性检查、关键数据审计、负向覆盖与故事复杂度检查、API 投影和基线对比；`checkStageGate` 重新检查模型并判定是否允许交付 API。`checkNativeApiSensor` 支持独立的 API 分析。

诊断报告契约（`SensorReport`、`SensorIssue`）及纯内存诊断索引由 `@evidence-poc/evidence-model-core` 提供。此包不依赖 Agent 或 LLM 运行时，也不提供浏览器入口。

```sh
pnpm exec nx test evidence-sensors
```
