---
title: 模块四：用例编译、契约比对与黑盒验收
description: 解析 layer:orchestration (evidence-acceptance 与 cli)：故事与负向派生编译、HTTP 执行器、Regression/DoD 门禁及 oasdiff/Schemathesis 集成。
docType: architecture
nxProjects:
  - evidence-acceptance
  - cli
nxTargets:
  - evidence-acceptance:test
  - cli:build
covers:
  - libs/evidence-acceptance/src/index.ts
  - apps/cli/src/router.ts
---

# 模块四：用例编译、契约比对与黑盒验收

<script setup>
import { withBase } from 'vitepress'
</script>

本模块位于 `layer:orchestration`（`scope:acceptance`），把“模型 + 投影契约 + 领域故事”编译为可独立执行、不可篡改的黑盒 HTTP 考卷，并整合双门禁筛选、原生 `oasdiff` 契约兼容性检查与 Schemathesis 模糊测试。

- **源码位置**：[`libs/evidence-acceptance`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-acceptance)、[`apps/cli`](https://github.com/JayClock/Evidence/tree/main/apps/cli)
- **子入口分层**：`evidence-acceptance/projection` 仅包含浏览器安全编译器（无磁盘 I/O 与进程调用）；Node 根入口与 `/runner`、`/commands` 负责渲染产物、HTTP 执行、契约对比与模糊测试。

---

## 1. 全链路数据流（Schema → Model → API → Acceptance）

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/flow-schema-to-acceptance-zh.svg')" alt="从 Schema 到模型再到黑盒验收数据流" />
  <div class="ev-diagram-caption">端到端数据流 · 从 .evidence/model 加载校验、CEL 派生预测、OpenAPI 3.1 投影到黑盒 HTTP 与契约测试执行</div>
</div>

---

## 2. 输入与输出边界

| 维度           | 说明                                                                                                                                                                                                      |
| :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**       | 已校验的 `DomainModelDocument`、投影后的 `DeliveryRoute[]` 与 OpenAPI 3.1 规格、测试目标服务地址 `--target <url>`（以及可选基线工作区 `--baseline-workspace`、Stub 映射 `--stub-map`）。                  |
| **输出**       | `.evidence/acceptance/evidence-acceptance.json` 清单、可选 Bruno `.bru` 调试集合、受管 `.github/workflows/evidence-*.yml`、以及 Regression/DoD 验收报告（JSON / Markdown / JUnit）与 `oasdiff` 差异报告。 |
| **核心不变量** | 验收导出先全部编译并通过 `assertOpenApiContract`，再原子替换输出目录；运行时测试使用 Node 原生 HTTP（不执行仓库里的 Bruno 脚本），Schema 漂移默认阻断通过。                                               |

---

## 3. 用例编译与五类确定性负向派生（`compiler/`）

`projectAcceptanceTests`（[`projectSuite.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-acceptance/src/compiler/projectSuite.ts)）把业务流程编译成两类测试流：

1. **手工编写流程（`origin: "authored"`）**：`storyCompiler.ts` 解析 `stories/` 里的 `primary`、`breach_branch` 与 `negative` 流程，绑定 `fixtures` 数据种子与前置步骤的 `stepRef` / JSONPath 路径参数。
2. **自动派生负向流程（`origin: "derived"`）**：`deriveNegativeFlows.ts` 扫描所有写接口并剔除作者已覆盖的断言，自动补齐五类负向拒收用例（外加声明了 `expect.capabilityError` 的外部能力错误场景）：
   - `auth.forbidden_role` → 期望 `403`（`role.forbidden`）
   - `input.missing_required` → 期望 `422`（`input.invalid`）
   - `input.forbidden_field` → 期望 `422`（`input.forbiddenField`，验证服务端拒绝客户端伪造派生/时标字段）
   - `state.duplicate_singleton` → 期望 `409`（`state.conflict`）
   - `state.breach_not_open` → 期望 `409`（`state.conflict`）

---

## 4. 运行时 HTTP 执行、双门禁与契约校验（`runner/` & `diff/` & `fuzz/`）

1. **黑盒 HTTP 执行器（`httpRunner.ts` & `flowExecutor.ts`）**
   - 真实发送 HTTP 请求，动态追踪响应头 `Location` 与 HAL / HAL-FORMS 超媒体链接，对 `asyncAcceptance` 端点自动轮询 `ev:result`；
   - 通过 `driftInspector.ts` 对每次响应执行契约 Schema 校验，捕获字段缺失、类型漂移或额外字段。
   - `--scope` 与 `--stub-map` 支持按单个 Context 或部署单元隔离测试外部依赖。
2. **Regression / DoD 双门禁（`suiteSelection.ts`）**
   - **`regression`**：对比 `--baseline-workspace`，回归执行基线已存在的流程；
   - **`dod`**：仅运行新增、步骤哈希（`computeStepHash`）发生变化或带 `dod` 标签的增量流程。
3. **原生契约 Diff 与 Fuzz（`oasdiffRunner.ts` & `schemathesisRunner.ts`）**
   - `compareContracts` 调用由 `pnpm api:setup` 安装的固定版本原生 **`oasdiff 1.38.0`**（`level >= 2` 判定为 breaking change），不降级为简化对比器；
   - `runFuzz` 调用由 `pnpm fuzz:setup` 安装的 **Schemathesis** 对已发布 OpenAPI 3.1 执行负向或全量模糊测试。

---

## 5. 最小验证命令

```sh
# 1. 运行验收与对比单元测试（如已运行过 pnpm api:setup）
pnpm nx test evidence-acceptance

# 2. 对内置参考后端跑通真实端到端 HTTP 验收
pnpm nx build cli
pnpm example:commodity-rfp:accept

# 3. 一次性校验所有 7 个分级教学案例的模型、故事报告与导出产物一致性
pnpm examples:verify
```

> 参考关联：[七个分级案例导览](/guide/examples) · [接入 CI 契约与验收门禁](/how-to/ci-gates)
