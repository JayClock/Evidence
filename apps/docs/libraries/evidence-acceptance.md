---
title: evidence-acceptance 黑盒验收与契约比对库
description: 验收清单、Bruno 集合、Playwright HTTP 门禁、Prism 响应漂移检测与原生 oasdiff 契约比对。
docType: library
nxProjects:
  - evidence-acceptance
nxTargets:
  - evidence-acceptance:build
  - evidence-acceptance:test
  - evidence-acceptance:typecheck
  - evidence-acceptance:lint
  - evidence-acceptance:export-tests
  - evidence-acceptance:diff
covers:
  - libs/evidence-acceptance/src/index.ts
  - libs/evidence-acceptance/src/diff/compareDiffTargets.ts
  - libs/evidence-acceptance/src/runner/index.ts
  - libs/evidence-acceptance/src/renderers/suiteRenderer.ts
---

# `evidence-acceptance` 黑盒验收与契约比对库

仅供 Node 使用的 `@evidence/acceptance` 负责序列化 HTTP 验收清单、Bruno 集合、用 Playwright API 执行黑盒门禁，以及调用原生 `oasdiff` 比对契约。包标签为 `layer:orchestration`、`platform:node`、`scope:acceptance`。

- 根入口提供套件读写与契约比对，`./runner` 提供 HTTP 执行与参数校验。
- 纯内存编译与渲染进程预览使用 [`evidence-acceptance-compiler`](/libraries/evidence-acceptance-compiler)。联合导出 OpenAPI 和验收产物、初始化工作区或生成受管工作流使用 [`evidence-delivery-pipeline`](/libraries/evidence-delivery-pipeline)。
- 作用域验收可为外部依赖上下文提供契约 Stub；被测系统必须独立运行。

## 1. 运行生成的验收套件

在工作区执行 `pnpm evidence export`，启动可重置的测试服务，再调用 CLI 和 RPC 共用的工作区入口。Playwright 只发送 HTTP 请求，无需安装浏览器。

```ts
import { acceptWorkspace } from '@evidence/runtime';

const report = await acceptWorkspace(process.cwd(), {
  targetUrl: 'http://127.0.0.1:8080',
  tiers: ['smoke'],
});
console.log(report.input?.executedSide, report.passed);
```

Runtime 核对已保存的模型、生效配置、展开后的完整清单和 OpenAPI 可达的所有本地文件。复核通过后，执行期间一直使用同一批步骤和校验器。后续修改在新任务中生效。仅有模型的基线会在内存中编译出套件。

已有经过验证的输入时，可向 `prepareAcceptanceSuite` 传入 `current: { suite, openApi?, stubSource? }`、同结构的可选 `baseline` 和显式凭据 `authProfiles`，返回值提供 `selectionDigest` 与 `execute()`。`runAcceptanceSuite` 接受同样的参数并直接执行。两个入口都只用 `suitePath` 标注报告来源。

> **响应漂移默认阻断**：Prism 按发布的 OpenAPI 校验响应。没有发布契约时，清单用 `responseSchemaRef` 查找 `responseSchemas`；`strictDrift: false` 仅将漂移降为提醒，不放宽业务断言。

## 2. 常见误用对比（Do / Don't）

| 主题                       | 推荐写法（Do）                                                                                               | 避免写法（Don't）                                                            | 对应守卫 / 报错                        |
| :------------------------- | :----------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- | :------------------------------------- |
| **导出产物同步验证**       | 修改模型后通过 `evidence export` 重新生成，再用 `evidence export --verify` 保证 `.evidence/acceptance/` 同步 | 手工改写 `evidence-acceptance.json` 或忽略模型变更后的重新导出               | `evidence export --verify` 校验失败    |
| **严格校验 UTC `asOf`**    | 业务时钟先经过 `validateAsOf`（严格 UTC RFC 3339）后再传给 `runAcceptanceSuite`                              | 省略 `asOf` 依赖本机本地时间，或传入 `2026-02-30` 等非法日历日期             | `validateAsOf` 抛错                    |
| **使用固定版本 `oasdiff`** | 比对契约前先执行 `pnpm api:setup` 配置 `oasdiff 1.38.0`                                                      | 缺失工具时用简单 JSON 对比冒充兼容性检查，或混用不兼容版本的 `oasdiff`       | `OasdiffError`（版本校验 fail-closed） |
| **按运行环境选子路径**     | 桌面渲染端预览仅导入 `@evidence/acceptance-compiler`；Node 端按需使用根入口或 `./runner`                     | 在浏览器或渲染进程直接导入根入口或 `./runner`（引入 `node:fs` 与子进程执行） | 打包失败 & ESLint 边界错误             |
| **作用域验收配 `--scope`** | 传 `--stub-map` 映射外部依赖地址时必须同时传 `--scope <id>` 隔离单一业务上下文                               | 不传 `--scope` 却指定 `--stub-map`，或在跨轮验收间不重置测试服务状态         | `--stub-map requires --scope`          |

## 3. 核心 API 速查

### 3.1 套件渲染与读取（`.`）

- **`renderAcceptanceSuite(projection, options?)`** 序列化验收清单，渲染 Bruno 文件、契约索引；返回路径到文件内容的映射，不落盘。
- **`parseSuite` / `readAcceptanceSuite` / `suiteManifest`** 支持从文本或磁盘校验并加载套件，提供清单文件名。

通过 `parseSuite` 或 `readAcceptanceSuite` 加载 `evidence-acceptance.json`。清单必须包含 `stepDefinitions`，流程按索引引用步骤。两个入口都会展开索引，返回完整流程。若旧清单直接在流程中内嵌步骤，请在工作区运行 `evidence export` 重新生成后再验收。

### 3.2 HTTP 执行器与漂移检测（`@evidence/acceptance/runner` & `.`）

- **`runAcceptanceSuite(options)`**：按 Tier 顺序并发执行（默认并发 `4`、`--bail` 失败剪枝祖先/后续阶段），支持 `gate: 'regression' | 'dod'`、`scope` + `stubMap` 外部契约 Stub 路由、`asyncPoll` 异步结果轮询与超媒体跟踪。
- **`validateAsOf` / `validateTargetUrl`**：严格校验 UTC RFC 3339 时间戳与无 query/fragment/凭据的 HTTP(S) URL。

如果编译器无法生成某项派生检查，JSON 报告的 `suites[].skippedDerivations` 会记录规则 `rule`、原因 `reason` 和来源。用 `sourceFlowId` 找到清单中的流程，再用 `sourceStepRef` 定位该流程中的步骤。多个旅程可以复用同一步骤。此类记录表示检查未生成，不能计为验收通过。旧清单若缺少来源流程，请重新运行 `evidence export`。

### 3.3 契约比对（`.`）

```ts
import { compareDiffTargets } from '@evidence/acceptance';

const result = await compareDiffTargets({
  base: './baseline-workspace',
  target: './candidate-workspace',
  cwd: process.cwd(),
});
if (result.kind === 'compared') {
  console.log(result.diff.hasBreakingChanges, result.diff.changelog);
} else {
  console.log(result.diagnostics);
}
```

`compareDiffTargets({ base, target, cwd? })` 只读比较工作区根目录、已保存的模型目录或 OpenAPI JSON 入口文件。工作区有已发布契约时优先使用发布版本，否则使用模型。两个模型分别采用各自工作区的交付设置。使用相对路径时传入 `cwd`。

- `compared` 返回完整的 `diff`，包含 `hasBreakingChanges`、`changes`、Markdown `changelog` 和原生比较器返回的 `details`。比较模型时还包含两侧的模型摘要。
- `invalid-model` 返回模型校验的 `diagnostics`。输入或工具出错时 Promise 拒绝，`OasdiffError` 提供比较器的 `stdout` 和 `stderr`。

`evidence diff` 输出变更日志或完整 JSON。兼容变更退出码为 `0`，破坏性变更为 `1`。模型校验失败时向 stdout 输出 `{ valid: false, diagnostics }`，输入或工具错误写入 stderr，两种情况的退出码均为 `1`。

已有内存 API 快照时可调用 `compareContracts(baseSnapshot, targetSnapshot, runner?)`，已有 OpenAPI 对象时可调用 `compareOpenApiContracts(base, target, runner?)`。`OasdiffRunner` 支持指定可执行文件路径和超时。

## 4. 常见错误与诊断排查表

| 错误 / 报错信息                                                 | 典型触发原因                                                                               | 修复方向                                                                       |
| :-------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `Invalid generated acceptance suite`                            | 目录下缺少 `evidence-acceptance.json`，或清单结构不符合 Schema / 步骤捕获顺序有误          | 重新执行 `pnpm evidence export --tests` 刷新交付物                             |
| `validateAsOf` / `validateTargetUrl` 抛错                       | `--as-of` 非严格 UTC `Z` 时间戳（如无效日历日期或带偏移），或 `--target` 含 query/fragment | 传入合法 UTC 时间（如 `2026-03-31T10:00:00Z`）与纯净基础 URL                   |
| `OasdiffError`                                                  | 未运行 `pnpm api:setup`、本地 `oasdiff` 版本不是 `1.38.0`，或契约比较超时                  | 先执行 `pnpm api:setup` 或通过 `EVIDENCE_OASDIFF_BIN` 指定 `1.38.0` 可执行文件 |
| `API_MODEL_MISMATCH` / `API_DIFF_INPUT_MISMATCH`                | 两侧的模型标识不同，或一侧解析为模型、另一侧解析为 OpenAPI 契约                            | 确认模型标识相同，且两边同为模型或同为 OpenAPI 契约                            |
| `DriftIssue`（`extraneous_field` / `missing_required`）         | 测试服务响应多出未建模字段（如手填或泄漏内部字段）、缺失必填字段或类型不符合 Schema        | 对照 `DriftIssue.path` 修正后端响应序列化并重新运行 `runAcceptanceSuite`       |
| `--stub-map requires --scope` / `No acceptance steps for scope` | 传入 `stubMap` 时未指定 `scope`，或所选 `scope`（上下文）内没有任何可执行步骤              | 同步传入 `--scope <id>`，并核对 `scope` ID 是否对应有效上下文                  |

## 5. 开发与验证命令

运行契约比对单测前，先配置固定版本 `oasdiff`：

```sh
pnpm api:setup
pnpm nx build evidence-acceptance
pnpm nx test evidence-acceptance
pnpm nx typecheck evidence-acceptance
pnpm nx lint evidence-acceptance
pnpm nx run evidence-acceptance:export-tests
pnpm nx run evidence-acceptance:diff
```

## 延伸阅读

- [模块四：用例编译、契约比对与黑盒验收](/architecture/acceptance-and-gates) — 了解编译分层、双门禁筛选与真实服务验收架构。
- [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates) — 在 CI 中串联 `oasdiff`、`regression`/`dod` 门禁与 Schemathesis Fuzzing。
- [三道独立关卡](/concepts/three-gates) — 明确黑盒运行时验收与静态检查、离线故事推演的本质区别。
