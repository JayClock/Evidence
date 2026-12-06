---
title: evidence-acceptance 黑盒验收与契约比对库
description: 领域故事与五类确定性负向验收编译、Node HTTP 黑盒执行与 Schema 漂移检测、原生 oasdiff 契约比对以及 Schemathesis 模糊测试。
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
  - libs/evidence-acceptance/src/commands.ts
  - libs/evidence-acceptance/src/runner/index.ts
  - libs/evidence-acceptance/src/projection.ts
  - libs/evidence-acceptance/src/fuzz/index.ts
---

# `evidence-acceptance` 黑盒验收与契约比对库

`@evidence-poc/evidence-acceptance` 是 Evidence Framework 的黑盒验收编排与契约演进库（`layer:orchestration`、`platform:node`、`surface:browser-safe`、`scope:acceptance`），把领域模型与 OpenAPI 3.1 投影编译为**不可篡改的 v14 HTTP 验收套件与 Bruno 调试集合、并发隔离执行器（支持 Regression / DoD 双门禁与按作用域 Stub 隔离）、原生 `oasdiff 1.38.0` 契约兼容性检查与 Schemathesis 模糊测试**。

- **多子入口分层**：根入口 `.` 汇总编译器、渲染器与对比能力；`./projection` 仅含浏览器安全编译器（零磁盘 I/O 与进程调用）；`./runner` 负责并发 HTTP 执行与报告；`./commands` 供 CLI 复用 `runDiff` / `runFuzz`；`./fuzz` 提供 Schemathesis 模糊测试与本地 OpenAPI Stub。
- **源码位置**：[`libs/evidence-acceptance`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-acceptance) · 公开导出路径为 `.`、`./commands`、`./runner`、`./fuzz`、`./projection`。

### 明确非目标（Non-Goals）

为坚守「黑盒外部考卷」定位，本包**刻意不包含**以下能力：

- **修改领域模型 AST**：验收编译器仅消费通过校验的 `DomainModelDocument`，不回写 `.evidence/model/`。
- **内置生产级业务后端或持久化数据库**：`./runner` 只在 `--scope` 模式下为**外部依赖上下文**提供契约 Stub；目标服务必须由被测系统独立运行。
- **跳过外部 CLI 配置静默降级**：原生契约比对（`./diff`）要求先通过 `pnpm api:setup` 配置 `oasdiff 1.38.0`，OpenAPI Fuzzing（`./fuzz`）为可选能力且需先执行 `pnpm fuzz:setup` 安装 Schemathesis。

## 1. 最小可运行闭环

下面的自包含示例展示了如何编译并渲染验收产物（`compileAcceptanceBaseline` / `renderDeliverables`）、校验业务时钟 `validateAsOf` 并加载套件 `readAcceptanceSuite`，以及通过 `runAcceptanceSuite` 执行黑盒验收或调用 `compareOpenApiContracts` 对比契约变化：

```ts
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { OasdiffRunner, compileAcceptanceBaseline, compareOpenApiContracts, readAcceptanceSuite, renderDeliverables, runAcceptanceSuite, validateAsOf } from '@evidence-poc/evidence-acceptance';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

async function compileAndVerifyAcceptance() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());

  // 1) 校验交付并编译验收基线（含 authored 主流与五类 derived 负向用例）
  const baseline = await compileAcceptanceBaseline(model);
  console.log('Compiled flows:', baseline.flows.length);

  // 2) 渲染 OpenAPI 发布物、v14 验收清单（evidence-acceptance.json）与 Bruno 调试集合
  const deliverables = await renderDeliverables(model, {
    openapi: true,
    tests: true,
    bruno: true,
  });

  // 3) 写入临时验收目录，用 readAcceptanceSuite + validateAsOf 校验输入合法性
  const dir = mkdtempSync(path.join(tmpdir(), 'evidence-accept-demo-'));
  try {
    for (const [relPath, content] of Object.entries(deliverables.files)) {
      const target = path.join(dir, relPath);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content, 'utf8');
    }

    const suite = await readAcceptanceSuite(dir);
    const clock = validateAsOf('2026-01-01T00:00:00Z');
    console.log('Loaded suite flows:', suite.flows.length, 'Validated clock:', clock);

    // 4) 对运行中的测试服务执行黑盒验收（示例使用空 filter 或真实 targetUrl）
    if (process.env['TEST_TARGET_URL']) {
      const report = await runAcceptanceSuite({
        suitePath: dir,
        targetUrl: process.env['TEST_TARGET_URL'],
        asOf: clock,
        concurrency: 4,
      });
      console.log('Acceptance passed:', report.passed, 'Tiers:', report.tiers);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // 5) 可选：在执行 pnpm api:setup 后对比两份 OpenAPI 3.1 契约兼容性
  if (process.env['EVIDENCE_OASDIFF_BIN']) {
    const openapi = JSON.parse(deliverables.releaseFiles['openapi.json']!) as Record<string, unknown>;
    const diff = await compareOpenApiContracts(openapi, openapi, new OasdiffRunner());
    console.log('Breaking changes:', diff.hasBreakingChanges); // => false
  }
}

void compileAndVerifyAcceptance();
```

> **响应漂移默认阻断**：`runAcceptanceSuite` 默认开启 `strictDrift: true`，通过 `inspectPayloadDrift` 按 JSON Schema 2020-12 校验每个响应体；即使 HTTP 状态码与业务字段断言通过，缺少必填字段、类型错误或未声明的额外字段仍会导致步骤失败。

## 2. 常见误用对比（Do / Don't）

| 主题                       | 推荐写法（Do）                                                                                          | 避免写法（Don't）                                                            | 对应守卫 / 报错                        |
| :------------------------- | :------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------- | :------------------------------------- |
| **导出产物同步验证**       | 修改模型后通过 `renderDeliverables` 或 `evidence export --verify` 保证 `.evidence/acceptance/` 同步     | 手工改写 `evidence-acceptance.json` 或忽略模型变更后的重新导出               | `evidence export --verify` 校验失败    |
| **严格校验 UTC `asOf`**    | 业务时钟先经过 `validateAsOf`（严格 UTC RFC 3339）后再传给 `runAcceptanceSuite`                         | 省略 `asOf` 依赖本机本地时间，或传入 `2026-02-30` 等非法日历日期             | `validateAsOf` 抛错                    |
| **使用固定版本 `oasdiff`** | 运行 `compareContracts` / `OasdiffRunner` 前先执行 `pnpm api:setup` 配置 `oasdiff 1.38.0`               | 缺失工具时用简单 JSON 对比冒充兼容性检查，或混用不兼容版本的 `oasdiff`       | `OasdiffError`（版本校验 fail-closed） |
| **按运行环境选子路径**     | 桌面渲染端预览仅导入 `@evidence-poc/evidence-acceptance/projection`；执行端按需导 `./runner` / `./fuzz` | 在浏览器或渲染进程直接导入根入口或 `./runner`（引入 `node:fs` 与子进程执行） | 打包失败 & ESLint 边界错误             |
| **作用域验收配 `--scope`** | 传 `--stub-map` 映射外部依赖地址时必须同时传 `--scope <id>` 隔离单上下文或部署单元                      | 不传 `--scope` 却指定 `--stub-map`，或在跨轮验收间不重置测试服务状态         | `--stub-map requires --scope`          |

## 3. 核心 API 速查

### 3.1 浏览器安全编译（`@evidence-poc/evidence-acceptance/projection`）

- **`projectAcceptanceTests(model, routes?, storyId?, contract?, options?)`**：展开故事 `forkedFrom` 继承步骤、计算 `networkCoverage` 并派生五类负向拒收测试流，产出 `AcceptanceProjection`。
- **常量与类型**：`acceptanceTiers`（`smoke` / `happy` / `authored_negative` / `derived_negative`）、`negativeDerivationRules`（`auth.forbidden_role`、`input.missing_required`、`input.forbidden_field`、`state.duplicate_singleton`、`state.breach_not_open`）、`AcceptanceFlow`、`AcceptanceStep`、`DomainSeed`、`NetworkCoverage`。

### 3.2 产物渲染与套件读取（`@evidence-poc/evidence-acceptance`）

- **`compileAcceptanceBaseline(model, hypermediaFormat?, selection?)`**：先执行 `buildDelivery` + `assertOpenApiContract` 再编译验收基线，供 `regression` / `dod` 门禁或内存预览使用。
- **`renderDeliverables(model, options)`**：一次性产出 `releaseFiles`（OpenAPI 3.1 交付树）与 `files`（v14 清单与可选 Bruno `.bru` 集合），任一静态或契约报错即中止。
- **`renderAcceptanceSuite` / `renderGithubWorkflows` / `readAcceptanceSuite` / `suiteManifest`**：分别负责 v14 套件规范化序列化（`evidence-acceptance.json`）、受管 `.github/workflows/evidence-*.yml` 生成与磁盘套件解析校验。

### 3.3 HTTP 执行器与漂移检测（`@evidence-poc/evidence-acceptance/runner` & `.`）

- **`runAcceptanceSuite(options)`**：按 Tier 顺序并发执行（默认并发 `4`、`--bail` 失败剪枝祖先/后续阶段），支持 `gate: 'regression' | 'dod'`、`scope` + `stubMap` 外部契约 Stub 路由、`asyncPoll` 异步结果轮询与超媒体跟踪。
- **`validateAsOf` / `validateTargetUrl`**：严格校验 UTC RFC 3339 时间戳与无 query/fragment/凭据的 HTTP(S) URL。
- **`inspectPayloadDrift(schema, payload)`**：基于 AJV 2020-12 产出结构化 `DriftReport`（`extraneous_field` / `missing_required` / `type_mismatch` / `schema_mismatch`）。

### 3.4 契约比对、命令与 OpenAPI Fuzzing（`.`、`./commands`、`./fuzz`）

- **契约比对（`.`）**：`compareContracts(baseSnapshot, targetSnapshot, runner?)`（校验同 `modelId`、无契约报错与超媒体格式变更检测）、`compareOpenApiContracts(base, target, runner?)`、`OasdiffRunner`、`OasdiffError`、`OASDIFF_VERSION`（`'1.38.0'`）。
- **CLI 命令封装（`@evidence-poc/evidence-acceptance/commands`）**：`runDiff`（返回 `exitCode` `0` 兼容 / `1` 破坏 / `2` 输入或工具错误）、`runFuzz`、`SchemathesisRunner`、`SCHEMATHESIS_VERSION`。
- **模糊测试（`@evidence-poc/evidence-acceptance/fuzz`）**：`runFuzz`、`startLocalFuzzStub`、`SchemathesisRunner`、`SCHEMATHESIS_VERSION`、`FuzzOptions`、`FuzzResult`。

## 4. 常见错误与诊断排查表

| 错误 / 报错信息                                                 | 典型触发原因                                                                               | 修复方向                                                                       |
| :-------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `Invalid generated acceptance suite`                            | 目录下缺少 `evidence-acceptance.json`，或清单结构不符合 v14 Schema / 步骤捕获顺序有误      | 重新执行 `pnpm evidence export --tests` 刷新交付物                             |
| `validateAsOf` / `validateTargetUrl` 抛错                       | `--as-of` 非严格 UTC `Z` 时间戳（如无效日历日期或带偏移），或 `--target` 含 query/fragment | 传入合法 UTC 时间（如 `2026-03-31T10:00:00Z`）与纯净基础 URL                   |
| `OasdiffError`                                                  | 未运行 `pnpm api:setup`、本地 `oasdiff` 版本不是 `1.38.0`，或契约比较超时                  | 先执行 `pnpm api:setup` 或通过 `EVIDENCE_OASDIFF_BIN` 指定 `1.38.0` 可执行文件 |
| `API_MODEL_MISMATCH` / `API_SCOPE_MISMATCH`                     | `compareContracts` / `runDiff` 对比的两个工作区 `modelId` 不同，或聚合与单上下文范围混用   | 确认基线与目标属于同一模型且双方使用一致的 `--context`                         |
| `DriftIssue`（`extraneous_field` / `missing_required`）         | 测试服务响应多出未建模字段（如手填或泄漏内部字段）、缺失必填字段或类型不符合 Schema        | 对照 `DriftIssue.path` 修正后端响应序列化并重新运行 `runAcceptanceSuite`       |
| `--stub-map requires --scope` / `No acceptance steps for scope` | 传入 `stubMap` 时未指定 `scope`，或所选 `scope`（上下文/部署单元）内没有任何可执行步骤     | 同步传入 `--scope <id>`，并核对 `scope` ID 是否对应有效上下文或部署单元        |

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
