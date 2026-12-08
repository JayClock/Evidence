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

`@evidence-poc/evidence-model-session` 负责模型编辑。它使用 [`evidence-model-core`](/libraries/evidence-model-core) 的只读图谱，并在实体键变更时，通过 [`evidence-fulfillment`](/libraries/evidence-fulfillment) 的规范寻址同步故事路径参数。它不读写文件，也不调用 IPC。

- **本地编辑：** `createModelSession` 管理当前文档、惰性图谱、选区与撤销/重做历史。通过 `session.dispatch` 提交类型化 `OperatorCommand`，不要调用私有变更函数。
- **外部写入：** 宿主调用 `prepareCommittedTransaction`，传入命令、理由、基线与外部来源（`agent` 或 `mcp`）。它会核对基线并生成正反补丁，渲染器把已提交事务重放进同一会话历史。若基线过期，应重新读取当前模型、审阅改动后再提交。
- **选区：** `describeSelectionContext`、`selectedEntityDetails` 与 `selectionOperators` 将有序选区适配成图谱事实和类型化命令。纯图谱查询仍由内核提供。

```ts
import { createModelSession } from '@evidence-poc/evidence-model-session';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const session = createModelSession({ document: createProcurementModel() });
session.dispatch({ operator: 'create_story', input: { story: createPaymentStory() } });
session.undo();
```

`MODEL_OPERATORS` 和 `executeOperator` 用于服务侧编排与测试。私有变更函数和 `testing/runMutation.ts` 不对外导出。

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-session
```

另见 [模型构建、CEL 与静态门禁](/architecture/model-and-derivation) 中的桌面与 MCP 写入流程。
