---
title: 模块四：用例编译、契约比对与黑盒验收
description: 故事与负向派生编译、工作区交付、HTTP 执行、Regression/DoD 门禁及契约检查。
docType: architecture
nxProjects:
  - evidence-acceptance-compiler
  - evidence-acceptance
  - evidence-delivery-pipeline
  - cli
nxTargets:
  - evidence-acceptance-compiler:test
  - evidence-acceptance:test
  - evidence-delivery-pipeline:test
  - cli:build
covers:
  - libs/evidence-acceptance-compiler/src/index.ts
  - libs/evidence-acceptance/src/index.ts
  - libs/evidence-delivery-pipeline/src/index.ts
  - apps/cli/src/router.ts
---

# 模块四：用例编译、契约比对与黑盒验收

<script setup>
import { withBase } from 'vitepress'
</script>

三个包把已校验模型与投影契约依次变成内存验收用例、工作区交付物和可执行的 HTTP 门禁：

- [`evidence-acceptance-compiler`](/libraries/evidence-acceptance-compiler) 是浏览器安全的投影层；在内存中编译故事流程、规则反例和技术拒收检查，不访问磁盘或子进程。
- [`evidence-acceptance`](/libraries/evidence-acceptance) 只供 Node 使用，负责发布验收计划与 Bruno 集合、执行 HTTP 门禁及比对契约。
- [`evidence-delivery-pipeline`](/libraries/evidence-delivery-pipeline) 只供 Node 使用，为 CLI 与桌面服务联合导出 OpenAPI 和验收产物、保护工作区修订并管理 CI 与导航文件。

---

## 1. 全链路数据流（Schema → Model → API → Acceptance）

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/zh/flow-schema-to-acceptance.png')" alt="从 Schema 到模型再到黑盒验收数据流" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/zh/index.html#/view/flow-schema-to-acceptance/')" target="_self">在 LikeC4 中查看从 Schema 到验收的时序</a></div>
  <div class="ev-diagram-caption">端到端数据流 · 从 .evidence/model 加载校验、CEL 派生预测、OpenAPI 3.1 投影到黑盒 HTTP 与契约测试执行</div>
</div>

---

## 2. 输入与输出边界

| 维度           | 说明                                                                                                                                                                                                                       |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**       | 已校验的 `DomainModelDocument`、投影后的 `DeliveryRoute[]` 与 OpenAPI 3.1 规格、测试目标服务地址 `--target <url>`（以及可选基线工作区 `--baseline-workspace`、Stub 映射 `--stub-map`）。                                   |
| **输出**       | `.evidence/acceptance/evidence-acceptance.json` 中的 AcceptancePlan v1、Bruno `.bru` 集合及能力卡、受管 `.github/workflows/evidence-*.yml`、以及 Regression/DoD 验收报告（JSON / Markdown / JUnit）与 `oasdiff` 差异报告。 |
| **核心不变量** | 交付流水线先校验 OpenAPI 3.1 并渲染全部输出，再原子替换输出目录。Playwright API 执行器不运行 Bruno 脚本，响应漂移默认阻断通过。                                                                                            |

---

## 3. 履约流、派生校验与规则反例编译

`projectAcceptanceTests` 按依赖拓扑展开 `prerequisites` 和违约分叉前缀，并用独立路径变量绑定真实凭证 ID。

1. **故事流程（`origin: "authored"`）** 编译主故事和违约处置分支。
2. **自动派生（`origin: "derived"`）** 从成功调用的前缀验证技术拒收：
   - `auth.forbidden_role` → 期望 `403`（`role.forbidden`）
   - `input.missing_required` → 期望 `422`（`input.invalid`）
   - `input.forbidden_field` → 期望 `422`（`input.forbiddenField`，验证服务端拒绝客户端伪造派生/时标字段）
   - `state.duplicate_singleton` → 期望 `409`（`state.conflict`）
   - `state.breach_not_open` → 期望 `409`（`state.conflict`）
   - `state.deadline_expired` → 期望 `409`，将业务时钟推过履约截止时间
   - `capability.error` → 按角色能力声明的错误逐项验证状态码与错误码（例如 `502`、`503`、`409` 或 `422`）
3. **规则反例（`origin: "rule_counterexample"`）** 使用 `rule.counterexamples` 变更目标步骤的输入或因果依赖，并验证实际拒绝来自指定规则。

---

## 4. 运行时 HTTP 执行、双门禁与契约校验（`runner/`、`diff/` 与受管工作流）

1. **黑盒 HTTP 执行器（`runner/playwright/`）**
   - 验收按阶段调度流程，每条流程使用独立的 Playwright HTTP 请求上下文。执行器跟随 `Location` 和 HAL 链接，按验收间隔轮询 `ev:result`。
   - Prism 按已发布 OpenAPI 校验响应状态码、媒体类型、响应头和响应体；缺少发布契约时，按 清单的去重表 `data.responseSchemas` 校验响应体。
   - `--scope` 内未用 `--stub-map` 映射的依赖由 OpenAPIBackend 有状态桩接管。
2. **Regression / DoD 双门禁**
   - **`regression`** 执行基线流程；**`dod`** 选择新增、线协议指纹变化或标记 `dod` 的流程。指纹包含解析后的响应 Schema。
3. **验证计划、兼容性与模糊测试**
   - `VerificationPlan` 记录适用的任务、输入和前置条件。`evidence verify contract` 检查模型及受管产物，并通过原生 `oasdiff` 对比有效的发布基线。`evidence verify acceptance --target <url>` 执行 HTTP 计划。
   - `evidence verify contract-fuzz` 调用固定版本的 Schemathesis 检查业务项目的测试部署。生成的 GitHub Actions YAML 负责触发、检出和报告上传，门禁判定由 CLI 执行。框架仓库的文档 CI 使用本地参考后端验证教程。

---

## 5. 最小验证命令

```sh
# 1. 运行验收与对比单元测试（如已运行过 pnpm api:setup）
pnpm nx run-many -t test -p evidence-acceptance-compiler,evidence-acceptance,evidence-delivery-pipeline

# 2. 对内置参考后端跑通真实端到端 HTTP 验收
pnpm nx build cli
pnpm example:commodity-rfp:accept

# 3. 一次性校验业务案例与工作流的模型、故事报告和导出产物
pnpm examples:verify
```

> 参考关联：[分级案例与工作流](/guide/examples) · [接入 CI 契约与验收门禁](/how-to/ci-gates)
