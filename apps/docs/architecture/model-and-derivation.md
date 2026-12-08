---
title: 模块二：模型构建、CEL 派生与静态门禁
description: 解析 layer:domain 核心引擎：DomainGraph、统一算子与 ModelSession 事务、原生 CEL 求值与 FmCheckReport v6 静态门禁。
docType: architecture
nxProjects:
  - evidence-model-core
  - evidence-fulfillment
  - evidence-model-session
  - evidence-cel
  - evidence-ingestion
  - evidence-canvas-interaction
nxTargets:
  - evidence-model-core:test
  - evidence-fulfillment:test
  - evidence-model-session:test
  - evidence-cel:test
  - evidence-ingestion:test
  - cli:build
covers:
  - libs/evidence-model-core/src/index.ts
  - libs/evidence-fulfillment/src/index.ts
  - libs/evidence-model-session/src/index.ts
  - libs/evidence-cel/src/index.ts
  - libs/evidence-ingestion/src/index.ts
---

# 模块二：模型构建、CEL 派生与静态门禁

<script setup>
import { withBase } from 'vitepress'
</script>

本模块位于 `layer:domain`（`platform:universal`），承载核心图结构、渐进式变更算子、原生 CEL 求值、离线故事推演与投影，以及静态质量检查。

三个模型包同属 `layer:domain` 与 `platform:universal`。依赖方向为 **会话层 → 履约层 → 内核**，会话层也直接读取内核。三个包均通过 Vite 打包测试拒绝 Node 内置模块。

- [`evidence-model-core`](/libraries/evidence-model-core): 只读图谱、静态门禁、诊断和故事投影。
- [`evidence-fulfillment`](/libraries/evidence-fulfillment): 规范路由寻址、情景回放、What-If 推演和动态故事漂移。
- [`evidence-model-session`](/libraries/evidence-model-session): 类型化算子、补丁事务、编辑选区与撤销/重做。

---

## 1. 输入与输出边界

| 维度           | 说明                                                                                                                                                        |
| :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**       | `DomainModelDocument`、非结构化原文/蓝图/合同片段（`evidence-ingestion`）、类型化算子命令或 RFC 6902 补丁、显式业务时标 `asOf` 与上下文作用域 `scopeRefs`。 |
| **输出**       | 惰性维护的 `DomainGraph`、包含正反补丁的 `ModelTransaction`、原生 CEL AST 与 `bigint` 安全求值结果、无 DOM 泳道布局几何、以及 `FmCheckReport`（v6）。       |
| **核心不变量** | 任何写操作不得破坏撤销历史与并发 revision；所有计算在内存中确定性完成，**不发送 HTTP 请求，也不读写系统时钟**。                                             |

---

## 2. 受控变更与 UI / 外部事务双写入路径

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/flow-desktop-mcp-write-zh.svg')" alt="桌面端与 MCP 单一事务写通道" />
  <div class="ev-diagram-caption">动态流 · 无论来自桌面 UI 还是内置 Pi / 外部 MCP 工具，所有模型变更都经类型化算子与宿主原子事务进入同一撤销栈</div>
</div>

1. **建模资料解析（`evidence-ingestion`）**
   - MCP 通过 `parse_service_blueprint` 解析服务蓝图，通过 `annotate_contract_clauses` 标注合同条款。建模 Agent 根据这些资料与用户确认的事实，调用受控算子写入模型。
2. **只读图谱与受控变更**
   - 内核的 `createDomainGraph` 构建实体索引、履约对（`FulfillmentPair`）与关系拓扑；`evidence-model-session` 的私有变更函数在 Immer 草稿上执行原地变更并校验业务守卫（例如禁止自引用关系、禁止删除仍被派生规则引用的目标属性、`plays_role` 方向检验）。
3. **统一算子契约与 `ModelSession`（`evidence-model-session`）**
   - UI 通过 `session.dispatch` 执行模型命令，Agent / MCP 通过 `evidence-mcp` 内的工具注册表提交类型化命令，两者共用 `MODEL_OPERATORS` 与 `executeOperator(document, command)`。算子不区分调用方；事务层保留 `source` 用于审计与审阅。
   - `createModelSession` 持有当前文档、惰性 `DomainGraph` 与 100 条正/反补丁历史；外部 MCP 写入先在桌面主进程核对模型基线和编辑会话 revision，执行类型化命令并生成 `PatchTransaction`，再由渲染进程通过 `applyCommittedTransaction` 重放入同一撤销/重做栈（ESLint 规则禁止 UI 层直接调用私有 `mutate` 或绕过 `session.dispatch`）。

---

## 3. 原生 CEL 解析与瞬态样例 Oracle（`evidence-cel`）

- **词法作用域分析（`analyzeCelExpression`）**：基于 `@marcbachmann/cel-js` 解析原生 CEL AST，识别并排除内建常量与宏局部变量（如 `all` / `exists` 中的迭代变量），供属性血缘（`lineage`）和 Inspector 诊断使用。
- **精确整数不丢精度（`celValueToJson`）**：`int` / `uint` 全程以 `bigint` 计算，超出 JavaScript 安全整数范围的值转为精确十进制字符串进入后续 OpenAPI 与验收断言，避免浮点舍入制造“伪绿灯”。
- **瞬态样例求值（`evaluateRuleOnExample`）**：要求显式传入 RFC 3339 `asOf` 时标与克隆后的类型化输入，不读环境时钟或外部文件；用于编译期预测派生字段结果，**不是后端业务模拟器**。

---

## 4. 静态门禁（`FmCheckReport` v6）与故事推演

`buildFmCheckReport`（`FM_CHECK_VERSION = 6`）把**模型静态一致性**与**交付范围完整性**严格分开：

- `consistent`：无静态语法/引用/溯源错误，且校验期间 `currentDigest()` 未发生外部变动。
- `complete`：未指定 `--scope` 时明确为 `null`（不假装完整）；指定 `--scope <contextId>` 后通过 `selectScope` 隔离目标上下文及跨合同角色实现，检查所有字段来源、时标、主请求与确认闭环，无缺口且 `consistent` 方为 `true`。
- `testExampleCount` & `humanConfirmation`：明确标注为“声明的故事步骤数（非执行次数）”与 `"not-asserted-by-machine"`。
- **故事与 What-If**：内核通过 `resolveStoryTraces` 解析静态轨迹，供 `evidence-canvas-interaction` 计算泳道布局与高亮。`evidence-fulfillment` 的 `evaluateWhatIfTrigger` 在内存中求值违约假设，不访问网络。
- **投影与上下文**：`evidence-model-core` 的 `projectModelStories` 与 `projectStoryFacts` 将轨迹投影为 CLI 和桌面端共用的故事场景与单据卡片，`evidence-fulfillment` 的 `buildWhatIfFocusContext` 组装选定履约请求的推演上下文。它们不调用 Agent，也不生成旁白；`evidence-agent` 继续提供面向模型的旁白写作规范。

---

## 5. 最小验证命令

```sh
pnpm nx run-many -t test -p evidence-model-core,evidence-fulfillment,evidence-model-session
pnpm nx test evidence-cel
pnpm nx test evidence-ingestion

# 使用样例运行带作用域的静态门禁与离线故事推演
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
```

> 参考关联：[三道独立关卡](/concepts/three-gates) · [锁定 CEL 派生与能力输出](/how-to/cel-derivation)
