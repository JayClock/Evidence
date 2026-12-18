---
title: evidence-model-session 模型会话库
description: 类型化模型算子、原子事务、不可变编辑状态、撤销重做与选区。
docType: library
nxProjects:
  - evidence-model-session
nxTargets:
  - evidence-model-session:build
  - evidence-model-session:test
  - evidence-model-session:typecheck
  - evidence-model-session:lint
covers:
  - libs/evidence-model-session/src/index.ts
  - libs/evidence-model-session/src/operators/registry.ts
  - libs/evidence-model-session/src/session/transactions.ts
---

# `evidence-model-session` 模型会话库

`@evidence/model-session` 负责模型编辑。它使用 [`evidence-model-core`](/libraries/evidence-model-core) 的只读图谱，并在实体键变更时，通过 [`evidence-fulfillment`](/libraries/evidence-fulfillment) 的规范寻址同步故事路径参数。它不读写文件，也不调用 IPC。

- **本地编辑：** `createModelSession` 管理当前文档、惰性图谱、选区与撤销/重做历史。通过 `session.dispatch` 提交类型化 `OperatorCommand`，不要调用私有变更函数。
- **外部写入：** 宿主调用 `prepareCommittedTransaction`，传入命令、理由、基线与外部来源（`agent` 或 `mcp`）。它会核对基线并生成正反补丁，渲染器把已提交事务重放进同一会话历史。若基线过期，应重新读取当前模型、审阅改动后再提交。
- **选区：** `describeSelectionContext`、`selectedEntityDetails` 与 `selectionOperators` 将有序选区适配成图谱事实和类型化命令。纯图谱查询仍由内核提供。

```ts
import { createModelSession } from '@evidence/model-session';
import { createPaymentStory, createProcurementModel } from '@evidence/model-core/testing';

const session = createModelSession({ document: createProcurementModel() });
session.dispatch({
  operator: 'upsert_stories',
  input: { stories: [{ kind: 'fulfillment', story: createPaymentStory() }] },
});
session.undo();
```

`MODEL_OPERATOR_NAMES` 包含 19 个算子。领域、合同与履约分别使用 `grow_domain`、`grow_contract`、`grow_fulfillment`。用 `trace_evidence` 围绕现有凭证补齐上游数据和派生。通用编辑使用 `upsert_entities`、`delete_entities`、`upsert_relationships`、`delete_relationships`、`upsert_stories`、`delete_stories`、`mutate_rules`、`update_model_manifest`。审阅与变化点使用 `record_assumptions`、`resolve_assumptions`、`upsert_dispute_playbacks`、`spawn_variation_story`、`roleify_and_invert_dependency`。`review_dispute`、`rename_ubiquitous_term` 由工作台执行。

在下游凭证或领域 `thing` 的 `tracesTo` 中填写上游 `targetRef`，可附 `label` 和适用的 `cardinality`。在当事方角色的 `playedBy` 中填写域内参与方，在上下文角色上填写另一上下文的合同，在凭证角色上填写跨上下文时点凭证或本地上下文角色。底层关系算子用于精确修边。`trace_evidence` 以 `anchorEvidenceRef` 定位现有凭证，原子提交支撑凭证、边界角色、引用、派生规则和字段来源。派生规则由目标字段触发，结果类型默认沿用目标字段类型。

实体引用接受业务键或 UUID。一个批次生成一个包含正向和逆向补丁的事务。单条实体或关系编辑使用只包含一项的数组。

用 `upsert_stories` 的 `steps.upsert` 修改履约故事时，`values` 按顶层字段合并。只传 `{ payment_proof_id: 'trace-88' }` 会保留原有 `id`，传 `{}` 会保留全部样本值。对象和数组字段整体更新。用 `removeValues: ['memo']` 显式删除字段，可同时修改其他字段。需要整体替换时单独传 `replaceValues`，传 `replaceValues: {}` 可清空样本。删除和替换仍须满足模型的必填约束。提交完整 `story` 仍会整体替换该故事。

`MODEL_OPERATORS` 和 `executeOperator` 用于服务侧编排与测试。私有变更函数和 `testing/runMutation.ts` 不对外导出。

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-session
```

另见 [模型构建、CEL 与静态门禁](/architecture/model-and-derivation) 中的桌面与 MCP 写入流程。
