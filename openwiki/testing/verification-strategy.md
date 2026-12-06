---
type: testing
title: 测试边界与验证策略
description: 按 Zod 契约、Immer 事务、Native CEL、业务泳道、API/派生负向流与 Tier 验收、Schemathesis Fuzz、桌面 IPC 及 Living C4 漂移选择最窄验证边界。
tags: [testing, vitest, fixtures, digests, negative-flows, fuzz, c4, desktop, cli, acceptance]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-66c2ef915cc65b281496d068
    resource: repo://apps/cli/vitest.config.mts
  - id: openwiki-source-1ea7682f1abe09b6e2edbf92
    resource: repo://apps/desktop/src/main/projectIpc.spec.ts
  - id: openwiki-source-5a8bb195f6c36951b548492b
    resource: repo://apps/desktop/tests/integration.spec.ts
  - id: openwiki-source-47ca9da7961156aadbba9a5c
    resource: repo://apps/desktop/tests/phase-3-loop.spec.ts
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-29536c90f762c67d4e41b9c9
    resource: repo://libs/desktop/testing/src/desktopApi.ts
  - id: openwiki-source-6d71eb468fb1263201f30ef6
    resource: repo://libs/evidence-acceptance/README.md
  - id: openwiki-source-af759cc68c4e7baab8cfa392
    resource: repo://libs/evidence-acceptance/src/compiler/deriveNegativeFlows.ts
  - id: openwiki-source-4b0050aca03b8341ead0fd50
    resource: repo://libs/evidence-acceptance/src/compiler/networkCoverage.ts
  - id: openwiki-source-5d3483c11d859cb7096b91d9
    resource: repo://libs/evidence-acceptance/src/fuzz/schemathesisRunner.spec.ts
  - id: openwiki-source-308b551091d63e8e127045ab
    resource: repo://libs/evidence-acceptance/src/runner/httpRunner.spec.ts
  - id: openwiki-source-a544df30c6a201129f85e07a
    resource: repo://libs/evidence-agent/src/client/acpAgentSession.spec.ts
  - id: openwiki-source-31bd0b97170aacf9a462374e
    resource: repo://libs/evidence-agent/src/harness/piAcpHarnessAgent.spec.ts
  - id: openwiki-source-062416ee8e7e3d6d3b09aaad
    resource: repo://libs/evidence-api/package.json
  - id: openwiki-source-561a740200649f731d1630c1
    resource: repo://libs/evidence-api/src/openapi/openapi.spec.ts
  - id: openwiki-source-708e179174bc4ebaab4551a5
    resource: repo://libs/evidence-api/src/projection/routes.spec.ts
  - id: openwiki-source-2050d152180fc886e9fc0d4f
    resource: repo://libs/evidence-api/src/testing/fixtures.ts
  - id: openwiki-source-65aecc4d0c320b921968555c
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.spec.ts
  - id: openwiki-source-4b16ae600d62bb250ded558c
    resource: repo://libs/evidence-model-core/src/validation/modelDigest.spec.ts
  - id: openwiki-source-d72e0b169ed5313d27b92071
    resource: repo://libs/evidence-model-core/tests/fixtures/README.md
  - id: openwiki-source-dedfc22fcf8046b31159c04e
    resource: repo://libs/evidence-model-io/src/workspace.spec.ts
  - id: openwiki-source-6ba748254f38112b13d529da
    resource: repo://nx.json
  - id: openwiki-source-7bc79a2fc50d74e54fb7a2bf
    resource: repo://tools/architecture/check-c4-drift.test.mjs
  - id: openwiki-source-f27af77e8be19bdb58ccc529
    resource: repo://tools/verify-example-contracts.mjs
  - id: openwiki-source-7c69eb298e88106dc73939dd
    resource: repo://tools/verify-fulfillment-examples.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-b58f839a189d87a7e1f37d39
    resource: repo://vitest.config.mts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 测试边界与验证策略

验证遵循“**改动哪个边界，就跑对应最窄测试**”原则：源码与 specs 是唯一权威，仅阅读测试代码不等于已执行通过，本页仅作为仓库测试分层地图而非永久绿灯证明。

---

## 1. 工具栈与按包测试入口

工程使用 **Node 22 + pnpm 12.16.1 + Nx 23.2.0**；Vitest 分别在各包内独立配置（`cli`、`evidence-schema`、`evidence-model-core`、`evidence-acceptance` 等使用 `node` 环境，`desktop` 以单 `jsdom` 项目覆盖 `renderer`/`main`/`tests`），`nx test` 默认依赖 `^build`（且 CLI 测试在拉起子进程前依赖先构建 `dist/cli.js`）。涉及 OpenAPI `diff` / 演化测试须先执行 `pnpm api:setup`，涉及契约 Fuzz 执行 `pnpm fuzz:setup`。

```bash
pnpm exec vitest run --config libs/evidence-model-core/vitest.config.mts src/session/jsonPatches.spec.ts
pnpm exec nx test evidence-acceptance
pnpm exec nx test desktop
pnpm c4:check && pnpm c4:test
pnpm exec nx run-many -t typecheck lint --all
```

---

## 2. 按职责分层的验证矩阵

| 边界层 | 代表测试文件 | 核心保护契约 |
| --- | --- | --- |
| **FM 语法与语义** | `libs/evidence-schema/src/validation/strictValidate.*.spec.ts`、`mapZodIssues.spec.ts` | strict 分支联合类型（FM v10 参与方归属、`capabilities`、终局救济、`negative` 故事）、稳定诊断码、未知键拒绝且不修改输入 |
| **模型编辑与会话** | `libs/evidence-model-core/src/mutations/*.spec.ts`、`session/createModelSession`、`jsonPatches.spec.ts` | 受控算子红线、Immer 草稿隔离与原子回滚、正反 RFC 6902 补丁及 RFC 6901 防原型污染 |
| **CEL / 血缘 / Oracle** | `libs/evidence-cel/src/engine/evaluator.spec.ts`、`exampleEvaluator.spec.ts`、`validation/traceability.spec.ts`、`fmCheck.spec.ts` | 原生词法作用域宏变量、64 位精确 `bigint` / 十进制串边界、显式 `asOf` 与纯 JSON 边界、`FM Check v6` 静态报告 |
| **无头布局与画布** | `evidence-canvas` 泳道/折线路由测试、`feature-canvas` & `feature-inspector` 组件 specs | Context 分带与阶段顺序、`libavoid` 折线、世界/局部坐标一致、单批 Undo 与原生 CEL 诊断 |
| **文件树与桌面生命周期** | `evidence-model-io` `workspace.spec.ts`、`desktop` `projectIpc.spec.ts`、`tests/integration.spec.ts`、`tests/phase-3-loop.spec.ts` | 不接管不完整工作区、防覆盖与外部变更冲突、双次保存零 churn、主进程 ACP 提交与真实 `ModelSession` 重放撤销 |
| **API 投影与网络** | `libs/evidence-api/src/projection/routes.spec.ts`、`openapi/openapi.spec.ts`、`projection/topology.spec.ts` | 业务根 URI、HAL / HAL-FORMS 媒体类型、部署叠加（Overlay）、Schema/消费者类型推导及 `oasdiff` 契约演化；`boundaries:drill` 证明 API 不反向依赖 Acceptance |
| **Acceptance v14（负向派生与网络覆盖）** | `evidence-acceptance/src/compiler/deriveNegativeFlows.spec.ts`、`networkCoverage.spec.ts`、`runner/httpRunner.spec.ts`、`diff/oasdiffRunner.spec.ts` | `deriveNegativeFlows` 自动补全 `auth.forbidden_role` / `input.missing_required` / `input.forbidden_field` / `state.duplicate_singleton` / `state.breach_not_open` 五类 403/422/409 用例（分叉运行时防虚假冲突）；`networkCoverageOf` 校验手写 Story 对 API 网络边的覆盖；Tier 编排与祖先失败剪枝、原生 HTTP 执行与 DoD 门禁 |
| **契约 Fuzz 与教学样例** | `evidence-acceptance/src/fuzz/schemathesisRunner.spec.ts`、`tools/verify-fulfillment-examples.mjs`、`tools/verify-example-contracts.mjs` | 7 个教学样例静态校验 + `export --verify` 一致性，及 `startLocalFuzzStub` + `evidence fuzz`（`Schemathesis`）回环扫描 |
| **Living C4 架构防漂移** | `tools/architecture/check-c4-drift.test.mjs` | 验证 `evaluateArchitectureDrift` / `runDriftCheck` 对 `.c4`、`i18n.zh-CN.json`、14 张 SVG 摘要与 Nx 项目标签/边界依赖的漂移识别与 `renderViewSvg` |

---

## 3. 测试注入与黄金 Fixture 纪律

- **隔离昂贵外部依赖，不伪造被测契约**：ACP / Pi Harness 测试通过受控本地子进程跑通真实传输；桌面组合测试注入 `sessionFactory`、`sensors` 与 `transport`，Renderer 通过 `installDesktopApi` 隔离 Electron IPC；同时 Socket 测试仍绑定真实 `0600` Unix Domain Socket，`oasdiffRunner` 运行真实下载的 `oasdiff` 二进制，`httpRunner.spec.ts` 启动真实 HTTP 服务器在临时端口接收请求。
- **黄金模型与不可变摘要契约**：
  - `libs/evidence-api/tests/fixtures.ts` 通过 `workspace:*` 的 `@evidence-poc/evidence-api/testing` 子入口向 `evidence-acceptance` 暴露共享 builder（先经过真实 FM 静态管线而非复制私有模型）。
  - `libs/evidence-model-core/tests/fixtures/` 保存标准验证夹具（如 `valid-traceable-subscription`、`invalid-missing-confirmation`）；`modelDigest` 与 `timelineSummary.sha256` 等确定性摘要属于报告契约，变更规范序列化格式必须同步核对并声明原因。
- **CI 分作业门禁（`.github/workflows/ci.yml`）**：按 `static-quality`（`boundaries:drill`、`c4:check && c4:test`、`lint,typecheck`）、`unit-tests`（`api:setup` 后全量单元测试）、`examples-matrix`（7 个教学样例）、`desktop-build` 与 `contract-fuzz`（Python 3.12 + `fuzz:setup` + `examples:fuzz`）拆份并行执行。

---

## 4. 相关页面

- [构建、打包与维护](../operations/build-and-package.md)
- [Promptfoo 评测与轨迹回流](./agent-evaluations.md)
- [CLI 交付工作流与质量门禁](../workflows/cli-governance.md)
- [静态门禁、CEL 与样例求值](../model/checks-and-simulation.md)
