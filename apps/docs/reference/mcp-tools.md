---
title: MCP 工具清单与写入边界
description: Pi、ACP 和外部客户端通过 MCP 调用的只读查询与受控写入算子。
docType: reference
nxProjects:
  - evidence-mcp
nxTargets:
  - evidence-mcp:test
covers:
  - libs/evidence-mcp/src/server/toolset.ts
  - libs/evidence-mcp/src/server/modelTools.ts
---

# MCP 工具清单与写入边界

当桌面工作台打开某项目时，内置 Pi、ACP CLI 以及通过 MCP 连接的外部客户端（Cursor、Claude Desktop）共用同一套 MCP 工具表面。连接后应先执行 `tools/list` 核对当前版本的工具 Schema，仅在要确认当前工作区时调用 `get_app_state`，读取当前选区直接用 `get_focus_context`。

## 工具分类清单

### 1. 画布、模型与会话（只读）

| 工具名                           | 作用                                                                                                                                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_app_state`                  | 确认打开的工作区、画布选区、传感器状态与 MCP 连接。                                                                                                                                            |
| `get_canvas_screenshot`          | 按 1:1 渲染当前画布或指定对象为 PNG，不含编辑器辅助线。                                                                                                                                        |
| `get_modeling_bootstrap_context` | 当前焦点、实体、规则和故事摘要，可选业务材料匹配。                                                                                                                                             |
| `get_focus_context`              | 当前选区或显式指定的建模焦点。                                                                                                                                                                 |
| `search_model_entities`          | 用 `query` 模糊匹配 key、英文 name 或中文 label，按 `category`、`kind`、`contextRef` 筛选。返回简要对象及 UUID，`total` 是截断前的匹配数，`limit` 默认 20、最大 100。                          |
| `get_domain_model`               | 返回实体、关系、规则和故事。指定 `contextRef` 时只保留以该上下文为主或步骤引用该上下文实体的故事，保留这些故事的完整定义。可用 `includeRules: false` 或 `includeStories: false` 省略对应集合。 |
| `get_model_history`              | 返回当前会话的算子事务摘要，最新优先，`limit` 默认 20、最大 100。可设 `includeBaselineDiff: true` 查看模型差异；没有会话基线时差异为 `null`，不读取 Git 历史。                                 |

### 2. 模型诊断与 API 预览（只读）

| 工具名                        | 作用                                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `inspect_context_map`         | 查看业务上下文地图与跨上下文依赖（边指向提供方，不是部署拓扑）。                                                                                                                                             |
| `inspect_fulfillment_request` | 查看指定履约请求的时限、已配对确认、多级处置链及违约规则。                                                                                                                                                   |
| `get_aggregate_tree`          | 查看聚合路径、写权限和归属角色。                                                                                                                                                                             |
| `list_domain_stories`         | 查看领域生命周期和操作步骤，可按 `contextRef` 筛选。                                                                                                                                                         |
| `get_implementation_context`  | 按切片键、操作、流程与调用实例或义务查阅能力和任务。`frontend` 查字段责任、角色可读结果与后续操作，`backend` 查服务规则，`testing` 查 HTTP 义务，`full` 查完整卡。                                           |
| `match_business_archetype`    | 根据业务材料给出内置业务范式、履约模式、命中依据与待确认问题。                                                                                                                                               |
| `inspect_story`               | 不传 `storyId` 时列出故事摘要、分叉树和问题计数；传入时返回原始故事、解析后的步骤和前提数据以及诊断。可用 `includeResolvedSteps: false` 或 `includeDrift: false` 跳过对应计算。                              |
| `evaluate_rule_or_scenario`   | `mode: 'rule'` 通过 `ruleId` 查看规则 AST 和输入引用，也可传以规则绑定为键的 `inputs` 试算；规则绑定业务时钟时需提供 `asOf`。`mode: 'scenario'` 只接收 `storyId`，在内存中试跑故事并返回各步的规则结果和值。 |
| `scan_model_health`           | 检查权责、异常处置、标的物与跨合同协作，发现项不阻塞保存或交付。                                                                                                                                             |
| `run_sensors`                 | 运行一致性和关键数据传感器。全图检查省略 `scope` 或传 `null`；指定范围时传独立上下文的业务键或 UUID。`includeKeyDataDetails: true` 附带同一轮检查的待决项和派生明细。                                        |
| `run_stage_gate`              | 判定已保存模型是否满足 `api` 阶段门禁。                                                                                                                                                                      |
| `get_api_diff`                | 比对当前画布与会话基线的 API 增量，可传 `proposedPatches` 试算，或设 `refreshSensors: true` 先刷新传感器。不会写入模型或确认基线。                                                                           |
| `get_api_topology`            | 返回已选 API 的上下文归属、业务路径和跨上下文依赖；不同于业务上下文地图。                                                                                                                                    |
| `get_api_network_next_hops`   | 按 `roleRef` 查已选 API 的入口，或再传 `routeId` 查询读取链接与动作元数据。                                                                                                                                  |
| `preview_flow_rename`         | 按明确的来源类型和 ID 预览标题或技术 ID 的变更，返回字段路径及 `previewRevision`。                                                                                                                           |
| `preview_openapi_contract`    | 在内存中投影并返回 OpenAPI 3.1 契约，不写入交付文件。                                                                                                                                                        |

### 3. 对象、关系与履约组织算子（写入）

| 类别         | 工具                                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| 模型生长     | `grow_domain`、`grow_contract`、`grow_fulfillment`、`trace_evidence`                                                              |
| 对象与关系   | `upsert_entities`、`delete_entities`、`upsert_relationships`、`delete_relationships`                                              |
| 故事与规则   | `upsert_stories`、`delete_stories`、`rename_flow`、`mutate_rules`                                                                 |
| 模型资料     | `update_model_manifest`                                                                                                           |
| 审阅与变化点 | `record_assumptions`、`resolve_assumptions`、`upsert_dispute_playbacks`、`spawn_variation_story`、`roleify_and_invert_dependency` |

实体引用接受业务键或 UUID，模型以 UUID 保存引用。`get_focus_context` 省略 `target` 或传 `null` 时读取当前焦点。显式目标只传一项：`target.kind` 为 `entities`、`relationship`、`gap_slot` 或 `story_review`，分别携带 `nodeRefs`、`edgeRef`、`gapSlotFocus` 或 `storyReviewFocus`。例如 `{"target":{"kind":"entities","nodeRefs":["contract.procurement"]}}`。

用 `grow_contract` 建立渠道和合同，`signedFromProposalRef` 连接终局方案与合同。用 `grow_fulfillment` 同批写入履约对、完成规则与已确认的违约救济：内嵌履约对先写 `result`，再写 `request`。`result.kind` 为 `confirmation` 时，可省略 `request.responsibleRoleRef`，由根合同推得对端；为 `proof_role` 时仍须显式指定请求角色。用 `breachOutcomes` 从正常 `requestRef` 衍生违约处置。

用 `trace_evidence` 从现有凭证追溯请求、前序确认、支撑凭证、边界能力与字段来源。`supportingEvidences[].anchorRef` 可在同一批中覆盖默认锚点，`completionRules` 可为请求绑定完成判断。已经显式连线的支撑凭证不再自动挂到锚点；如果两条边都需要，记得在锚点的 `tracesTo` 中也声明引用。

自研聚合使用 `grow_domain`。用 `upsert_stories` 一次提交故事、演练数据、旅程、假设与争议举证。首条故事如用到合同或渠道的领域标的，在 `fixtures` 中预置，并让相关步骤在 `basedOn` 引用该 fixture 的 ID。这五个写工具返回 `sensorBlockers` 摘要。

修改显示标题时，用 `preview_flow_rename` 的 `{ "rename": { "source": { "kind": "journey", "id": "finance" }, "mode": "title", "newTitle": "财务全程" } }`，不会改变 ID。只有确实要迁移技术 ID 时才用 `mode: "id"` 和 `newId`。核对影响并确认后，把预览返回的 `rename` 和 `previewRevision` 原样提交给 `rename_flow`；模型有变化时重新预览。一次撤销可恢复本次模型变更。外部链接、脚本、集成和历史产物不迁移，请另行核对。

通用编辑使用数组。以下 `upsert_entities` 入参在一次事务内修改单张报价单的名称和备注。

```json
{ "entities": [{ "ref": "proposal.subscription", "label": "企业软件年费报价", "notes": "价格按年计算。" }] }
```

## 匹配业务材料 {#business-pattern-matching}

用 `get_modeling_bootstrap_context` 对照当前工作区查看匹配建议，或用 `match_business_archetype` 独立匹配同一份材料。两者都是只读工具。以下是使用相同材料的两组 MCP `tools/call` 参数。

```json
{ "name": "get_modeling_bootstrap_context", "arguments": { "businessBrief": "先询价租设备，按月结算用量，退租检查后退押金" } }
```

```json
{ "name": "match_business_archetype", "arguments": { "summary": "先询价租设备，按月结算用量，退租检查后退押金" } }
```

提供材料时，两种调用在响应顶层返回相同的匹配字段，包括 `matchVersion: 2`、`catalogVersion: 1` 和去掉首尾空白的 `businessBrief`。`matches` 最多返回三个业务范式，每项带有 `archetypeId`、`title`、`spine` 和 `assumption`。旧字段 `matches[].example` 已弃用，在第 2 版为兼容保留。客户端使用 `archetypeId` 作为稳定标识。`patterns` 最多返回六个履约模式，每项带有 `patternId`、`title`、`spine`、可能涉及的角色 `roles` 和待确认问题 `questions`。两类候选都带有 `source: "builtin"`、命中短语 `evidence` 和适用理由 `reason`。顶层 `questions` 汇总间接线索、材料内冲突和待核对的缺口。

建模起点额外返回 `focus` 以及 `model` 中已有的实体、规则和故事摘要。`model.briefMentions` 列出与材料文本重合的对象和规则 ID，也包含这些对象关联的规则，供对照模型核实。省略 `businessBrief` 或传 `null` 时只返回 `focus` 和 `model`，不含 `briefMentions`。独立匹配必须传 `summary`。两个工具都拒绝空字符串和纯空白字符串。材料有效但未命中时，候选数组为空，可以根据材料继续起草。

写入前按业务键或 UUID 复用已有对象，并核对已有规则。候选与材料或已确认事实有出入时，以材料和已确认事实为准。材料和现有模型有出入时，指出冲突的事实或规则，保留原模型，等用户确认适用口径。将缺失信息记成待审阅假设。主体、价格、期限、权责和验收结果都需要业务依据。

## 架构边界与使用准则

- **传输安全**：桌面只监听 `127.0.0.1` 并要求每次启动生成的 Bearer 令牌。Streamable HTTP 客户端可直连；仅支持 stdio 的客户端使用 `evidence mcp --stdio --bridge` 转发。ACP 令牌仅能访问所属编辑窗口。
- **只通过类型化算子写入**：不要直接编辑 `.evidence/model/*.json`，也不要提交 JSON Patch 写入。主进程核对模型快照后执行算子，生成可审阅、可撤销的补丁。`get_api_diff` 的 `proposedPatches` 仍可只读试算，不会修改模型。
- **非幂等写入重试原则**：写算子带有 `destructiveHint: true` 与 `idempotentHint: false` 标记；如果调用超时，应先调用 `get_domain_model` 读取当前状态，确认是否已落入事务后再决定下一步操作。
- **查询和预览只读**。`get_implementation_context` 查询当前修订。`get_api_diff` 与 `preview_openapi_contract` 提供预览及诊断。桌面保存与 `evidence export --watch` 同步发布契约、实现计划和验收产物。用 `pnpm evidence export` 显式发布，再从 `.evidence/INDEX.md` 选择离线交付或验证入口。
