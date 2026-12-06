---
type: orchestration
title: 原生传感器与阶段门禁
description: 共享 SensorReport 如何承载 FM 静态检查、关键数据、API 投影与负向覆盖审计五类传感器的诊断，以及阶段门禁和 ProblemsPanel 如何消费这些结论。
tags: [sensors, stage-gate, diagnostics]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-34616781ee43c94607ccca92
    resource: repo://apps/desktop/src/renderer/components/BottomStatusBar.tsx
  - id: openwiki-source-6a569b2430203dde1ec18e6b
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorDiagnostics.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-62334b24779c75966cac5f92
    resource: repo://libs/desktop/feature-canvas/src/diagnosticIndex.spec.tsx
  - id: openwiki-source-f172557f5294fb7b6d40b660
    resource: repo://libs/desktop/feature-canvas/src/diagnosticIndex.ts
  - id: openwiki-source-a27fc3a5c37a02b5a2e16bcd
    resource: repo://libs/desktop/feature-diagnostics/src/ProblemsPanel.tsx
  - id: openwiki-source-13f52fb4800dd579eb332cd6
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/modelSources.ts
  - id: openwiki-source-c04eb3f2becdc2db18da73a3
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeApiSensor.ts
  - id: openwiki-source-927bfc1b444014ab3494be8c
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeNegativeCoverage.ts
  - id: openwiki-source-62d32de2cdcb9ce8b6e6ae9d
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeSensors.spec.ts
  - id: openwiki-source-1dfebe4ac03aac402d4eeba9
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeSensors.ts
  - id: openwiki-source-1f91a0904801fda4a6bbc7e4
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeStageGate.ts
  - id: openwiki-source-961040e0ec25738ab11121de
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.spec.ts
  - id: openwiki-source-2da2689c8b8685a06790cacd
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.ts
  - id: openwiki-source-0f0160530ca13468303f5c14
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorsEngine.spec.ts
  - id: openwiki-source-6f04de9cd5b37856e059a081
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorsEngine.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 原生传感器与阶段门禁

`libs/evidence-agent-sensors/src/sensors` 分三层：native 传感器计算事实，`sensorReport` 折叠诊断，`sensorsEngine` 决定下游交付门禁。它们只读分析而不改写模型；静态或传感器通过不等同于 HTTP 后端验收或业务批准。

## 一份输入与报告协议

磁盘路径经 `loadModelSources` 读取 `.evidence/model` 和原始文件字节，形成 `sourceIssues`、SHA-256 `digest` 与 `rereadDigest`；各传感器共享同一份文档及 `stories`，不再单独读取 Scenario/Instance 套件。FM check 默认再次读取文件摘要以检测检查期漂移；直接传入 `*.evidence.json` bundle 路径会被 native sensors 拒绝。内存 `document` 则以规范 JSON 摘要与恒定 `rereadDigest` 构造快照，不触发磁盘 `FM_INPUT_CHANGED`。`RunSensorsInput` 不提供跳过二次读取的开关。

`SensorIssue` 现有五类 `source`：`check_fm`、`audit_key_data`、`audit_api`、`audit_negative_coverage` 与 `stage_gate`，严重级别分为 `block`、`warn`、`info`，并携带稳定 `code`、可选 `title`、`targetNodeId`、`apiOperation`（用于路由或已删除操作定位）、`contextRef`、`suggestion` 与 `negativeCoverage`（关联 `ruleRef` / `capabilityOperation`）。通用 `issue` 构造器以 `source:code:identity` 生成 `issueId`（`identity` 默认取消息文本，孤立合约 `CONTRACT_CONTEXT_ISOLATED` 使用实体 ID）；API 差异可在描述中附带 `method`/`path`。`finalizeSensorReport` 使用 `Map` 按 `issueId` 去重（后值覆盖且保留键顺序），重算严重计数；`passed` 和 `canPreviewApi` 仅表示 `blockCount === 0`。不可用传感器会产生 `block` 级 `SENSOR_UNAVAILABLE`。

关键数据待决项生成 `warn` 级 `KEY_DATA_DECISION_OWED` 并定位到 `entity#attribute`，列表输出上限 40 条而 `summary` 统计全量；无待决（含空台账）时输出一条 `info` 级 `KEY_DATA_RESOLVED`，`resolvedCount = max(0, totalItems - decisionOwedCount)`。

`isStageGateReady` 要求显式通过 `stageGate`、零待决关键数据、零 `block`，且当存在 `apiSummary` 时要求零未覆盖实体与零破坏性变更。常规 `runFullSensors` 不传入 `stageGate`，因此其 `false` 仅代表门禁尚未运行，状态栏不能把草稿检测当作自动批准。

## 传感器机制

- **FM**：`errors` 映射为 `block/FM_INCONSISTENT`；`gaps` 映射为 `warn/FM_SCOPE_GAP`；`inputChanged` 为 `warn/FM_INPUT_CHANGED`；`advisories` 保留各自 `code` 作为 `warn` 并定位到 `entityId`。旧 `FM_NO_SCENARIO` 已移除。
- **关键数据台账**：复用 FM 分析生成的 `traceability`，防止双份追溯矛盾；待提供方决议虽仅属 `warn`，但仍阻断 `isStageGateReady`。
- **负向故事覆盖（`audit_negative_coverage`）**：`runNativeSensors` 调用 `runNativeNegativeCoverage`，基于 `negativeCoverageGaps(createDomainGraph(model))` 检查规则与边界能力操作是否缺乏负向分支覆盖，并以 `info` 级诊断写入报告，供桌面端提供一键澄清/补齐入口。
- **API 投影与差异**：`checkNativeApiSensor` 对比当前与基线/已发布契约，经 `oasdiff` 检查破坏性变更；覆盖率仅统计 `category === 'evidence'` 实体（不把参与方或角色当公共 CRUD）。未覆盖实体的 `API_COVERAGE_GAP` 为 `warn`，快照 error 诊断为 `block`、其他为 `warn`；基线非法或 `level >= 2` 变更在 `draft` 模式下为 `warn`、在 `release` 模式下升级为 `block`。无发现时输出 `info/API_ALIGNED`（不代表发布批准）。旧手工 `API_DERIVATION_DRIFT` 已不再计算。
- **API 异常隔离**：当 `checkNativeApiSensor` 抛出异常时，`runNativeSensors` 保留已经计算出的 FM、关键数据与负向覆盖结论，仅追加 `audit_api:SENSOR_UNAVAILABLE` 阻塞项并在 `unavailableSensors` 中标出 `audit_api`。

## Version 6 阶段门禁

`nativeStageGate` 直接消费 FM 报告而不重解析模型：要求 **`checkVersion === 6`**、`consistent === true`、`complete === true`、`valid === true`、`inputChanged === false`、`errors`/`gaps` 均为空、作用域非空，且所请求的每个 `scope` 都包含在 `scopeRefs` 中。所有拒因累积返回，不使用人工豁免标记。

`createSensorsEngine().checkStageGate` 当前仅支持 `target: 'api'`：每次门禁都会以 `apiMode: 'release'` 重新执行全量原生传感器，再以传入或新生成的 `fmCheck` 与非空 `scopeRefs` 评估门禁。对于 `audit_api` 发现项，门禁会收集所有 `block` 以及除 `API_NETWORK_DIAGNOSTIC_CODES` 以外的 `warn`（API 路由网络警告不阻塞阶段门禁），同时校验外传 `fmCheck.modelDigest` 与最新模型摘要一致（旧 `visualization` 目标已删除）。MCP 投影为 `{ passed, exitCode, blockingReasons }`，任何异常都会关闭门禁而不伪造退出码 0。

## 诊断如何到达界面

主进程 `agentRuntime` 捕获 `live` 快照、请求序列号和 `documentRevision`，仅在未被后续请求覆盖且镜像未变化时发布 `SensorReport`。渲染端 `useSensorsState` 订阅按 `rootPath` 过滤的推送并读取最新缓存；无缓存时不自动启动内存扫描，仅在显式 refresh 时触发，而磁盘保存后的检查由流水线负责。

编辑器优先采用匹配 `live` revision 的手动报告，否则使用已保存修订对应的产物流水线报告；加载中或报错时不绘制节点诊断。`createDiagnosticIndex` 仅接受显式引用：将 `targetNodeId` 按 `#` 拆出实体 ID 并在当前文档核验存在性，否则仅当 `contextRef` 确为上下文实体时回退挂接，不从消息文本猜测 ID；每个节点按 `issueId` 去重并取最高严重级。

`ProblemsPanel`（位于 `libs/desktop/feature-diagnostics`）按严重级分组提供筛选、计数、过期状态与当前高亮提示：普通问题仅在 `canFocusIssue` 为真时显示“定位”；对于 `source === 'audit_negative_coverage'` 且带 `suggestion` 的负向覆盖条目，隐藏技术性 `code/target` 行并渲染专属处置按钮（通过 `onResolveNegativeCoverage` 触发澄清流程）。`filterIssues` 独立于组件可测。

## 验证与邻接

`sensorReport.spec.ts`、`nativeSensors.spec.ts` 与 `sensorsEngine.spec.ts` 保护严重性归类、`Map` 去重与计数、40 条台账上限、不可用失败隔离、`audit_negative_coverage` 输出、v6/空 scope 门禁以及 API `release` 门禁对 `API_NETWORK_DIAGNOSTIC_CODES` 的处理；`nativeApiSensor.spec.ts` 保护草稿/发布严重级差异与异常隔离；`diagnosticIndex.spec.tsx` 与 `ProblemsPanel.spec.tsx` 覆盖节点挂接与面板交互。

参见 [静态门禁、CEL 与样例求值](../model/checks-and-simulation.md)、[关键数据、派生与来源追溯](../language/key-data-and-provenance.md)、[ACP Agent 与 Pi Harness](./pi-harness.md)、[统一 CLI 与分层验收工作流](../workflows/cli-governance.md)。
