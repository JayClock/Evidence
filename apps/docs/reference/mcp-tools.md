---
title: MCP 工具清单与写入边界
description: Evidence 桌面端暴露给内置 Pi、ACP 与外部 MCP 客户端的只读查询、文本/蓝图解析及受控写入算子清单。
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

当桌面工作台打开某项目时，内置 Pi、ACP CLI 以及通过 `--mcp-stdio` 连接的外部客户端（Cursor、Claude Desktop）共用同一套 MCP 工具表面。连接后应先执行 `tools/list` 核对当前版本的工具 Schema，再调用 `get_app_state` 确认已加载的工作区。

## 工具分类清单

### 1. 读取画布状态与选区（只读）

| 工具名                     | 作用                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `get_app_state`            | 返回当前打开的工作区、画布选区、阶段门禁结论与 MCP 连接状态。                        |
| `get_domain_model`         | 返回完整领域模型 AST（实体、关系、规则），支持按 `contextRef` 过滤。                 |
| `get_selected_entity`      | 返回当前选中对象的定义、上下文、进出关系、规则与成对履约结构。                       |
| `get_key_data_audit`       | 返回关键数据台账中尚未确定提供方或派生规则的属性列表。                               |
| `get_canvas_screenshot`    | 按 1:1 渲染当前画布或指定对象为纯模型 PNG（自动隐藏选区高亮与缩放控件）。            |
| `get_canvas_focus_context` | 读取本轮选区或指定 `nodeRefs` / `edgeRef`，返回上下文、候选算子与 What-If 推演情境。 |

### 2. 只读分析、体检与投影检查

| 工具名                         | 作用                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `inspect_context_map_topology` | 查看上下文地图与跨上下文业务依赖（边指向提供方，不代表部署拓扑）。                   |
| `inspect_fulfillment_request`  | 查看指定履约请求的时限、已配对确认、多级处置链及违约规则。                           |
| `scan_model_health`            | 运行履约建模法体检并返回权责、异常处置、标的物与跨合同协作线索（不阻塞保存或交付）。 |
| `run_sensors`                  | 运行静态一致性与关键数据传感器（支持按 `scope` 过滤），写入后用它复核结果。          |
| `run_stage_gate`               | 判定当前模型是否满足 `api` 阶段门禁条件。                                            |
| `get_api_diff`                 | 只读比对当前画布与会话基线的 API 增量，支持通过 `proposedPatches` 试算。             |
| `read_context_topology`        | 返回已选接口的上下文归属、业务路径与跨上下文依赖。                                   |
| `export_openapi_contract`      | 返回当前模型投影出的 OpenAPI 3.1 JSON 契约（只读预览）。                             |
| `sync_api_projection`          | 在内存中重新投影并刷新报告，不写盘或确认发布。                                       |

### 3. 业务文本与蓝图解析（只读）

| 工具名                      | 作用                                                                   |
| --------------------------- | ---------------------------------------------------------------------- |
| `annotate_contract_clauses` | 将协议原文分类为业务逻辑、领域逻辑和法务套话，并标出计算条款。         |
| `parse_service_blueprint`   | 将「阶段 / 活动 / 凭证 / 当事人 / 标的物」服务蓝图解析为履约骨架草稿。 |

### 4. 对象、关系与履约组织算子（写入）

| 类别                       | 工具名                                                                                                                                                                                                                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **对象与关系增删改**       | `create_entities`、`batch_add_evidence_stubs`、`update_entity`、`rename_entity`、`rename_relationship`、`delete_entities`、`create_relationship`、`delete_relationship`、`set_relationship_flow`、`update_relationship_cardinality`、`link_cross_context_evidence`、`identify_subject_matter` |
| **权责、角色与成对履约**   | `rebind_responsible_role`、`expand_context_role`、`split_evidence_to_pair`、`promote_evidence_to_confirmation`、`link_proposal_to_rfp`、`bind_party_role`、`bind_boundary_role`、`assign_fulfillment_context`、`roleify_and_invert_dependency`                                                |
| **属性、能力、规则与违约** | `add_attribute`、`update_attribute`、`remove_attribute`、`define_role_capability`、`remove_role_capability`、`bind_key_data_source`、`create_rule`、`update_rule`、`delete_rule`、`record_breach_outcome`                                                                                     |
| **故事与验收场景**         | `create_story`、`fork_story`、`upsert_story_step`、`reorder_story_steps`、`remove_story_step`、`replace_story`、`delete_story`                                                                                                                                                                |
| **上下文与模型资料**       | `create_contract_context`、`set_context_roots`、`update_model_manifest`                                                                                                                                                                                                                       |

## 架构边界与使用准则

- **传输安全**：桌面只监听 `127.0.0.1` 并要求每次启动生成的 Bearer 令牌。Streamable HTTP 客户端可直连；仅支持 stdio 的客户端使用 `headless.js --mcp-stdio` 转发。ACP 令牌仅能访问所属编辑窗口。
- **只通过类型化算子写入**：不要直接编辑 `.evidence/model/*.json`，也不要提交 JSON Patch 写入。主进程核对模型快照后执行算子，生成可审阅、可撤销的补丁。`get_api_diff` 的 `proposedPatches` 仍可只读试算，不会修改模型。
- **非幂等写入重试原则**：写算子带有 `destructiveHint: true` 与 `idempotentHint: false` 标记；如果调用超时，应先调用 `get_domain_model` 读取当前状态，确认是否已落入事务后再决定下一步操作。
- **显式发布仍需 CLI**：`sync_api_projection` 与 `export_openapi_contract` 仅用于预览与诊断；真正写出 `.evidence/delivery/release/`、`.evidence/acceptance/evidence-acceptance.json`（可选附带 Bruno 调试集合）与工作流文件请运行 `pnpm evidence export`，再对运行中的后端执行 `pnpm evidence test`。
