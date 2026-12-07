---
type: workflow
title: 统一 CLI 与分层验收工作流
description: 统一 Evidence CLI 的契约索引与工作区导航、分层 Playwright API 验收和生成式 GitHub 工作流门禁。
tags: [cli, acceptance, tiers, negative-flows, fuzz, schemathesis, governance, bruno, oasdiff, ci]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T05:09:43.050Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-fd189a15e19db91275487e84
    resource: repo://apps/cli/src/commands/export.spec.ts
  - id: openwiki-source-0665c978968bd863d445c79a
    resource: repo://apps/cli/src/commands/export.ts
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-97029bfc63aaa8f0d97e713c
    resource: repo://apps/cli/src/commands/test.ts
  - id: openwiki-source-6a69f183c90177cfe37773cb
    resource: repo://apps/cli/src/commands/verifyDeliverables.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-02a26c76270021edd7d42c0b
    resource: repo://apps/cli/tests/governance.e2e.spec.ts
  - id: openwiki-source-0e5f54b2760a7fffae7e836c
    resource: repo://apps/cli/tests/story-command.e2e.spec.ts
  - id: openwiki-source-e9f3db93565f2ef43eb5bb8c
    resource: repo://apps/desktop/src/main/storyIpc.ts
  - id: openwiki-source-43eb7034377ae7c409649f49
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.spec.tsx
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-fc2005a72d7399888714d9d6
    resource: repo://libs/evidence-acceptance/src/compiler/projectSuite.ts
  - id: openwiki-source-fd8afb702d3bc576d1d68e92
    resource: repo://libs/evidence-acceptance/src/compiler/types.ts
  - id: openwiki-source-49c62f3ade6c768711f1ac2a
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/brunoRenderer.ts
  - id: openwiki-source-663655f3d75bd883bbbd918e
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexProtocol.ts
  - id: openwiki-source-6ba5f007a712040f96721d99
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.spec.ts
  - id: openwiki-source-36b47eb991c779decb9faa02
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.ts
  - id: openwiki-source-b2b6bd8dc23c144f9497eba7
    resource: repo://libs/evidence-acceptance/src/renderers/githubWorkflows.ts
  - id: openwiki-source-13c229acad31975e3c8c7715
    resource: repo://libs/evidence-acceptance/src/renderers/suiteRenderer.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-2cd6d1a43cf314f889be3189
    resource: repo://libs/evidence-acceptance/src/runner/playwright/configBuilder.ts
  - id: openwiki-source-cec6296407a616e6b1ccf9b9
    resource: repo://libs/evidence-acceptance/src/runner/playwright/flowSteps.ts
  - id: openwiki-source-a3eb52450ab0590d355607e1
    resource: repo://libs/evidence-acceptance/src/runner/playwright/specEntry.ts
  - id: openwiki-source-a83268a09f8a2db8e23b1e95
    resource: repo://libs/evidence-acceptance/src/runner/suiteDrift.ts
  - id: openwiki-source-3bf2637afb6a612cd6f62ce5
    resource: repo://libs/evidence-acceptance/src/suite/schema.ts
  - id: openwiki-source-bdcee22ff83fec4b08c699a4
    resource: repo://libs/evidence-acceptance/src/suite/selection.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-73daac08e5271319ebdccd2d
    resource: repo://libs/evidence-model-io/src/managedSections.ts
  - id: openwiki-source-f27af77e8be19bdb58ccc529
    resource: repo://tools/verify-example-contracts.mjs
  - id: openwiki-source-7c69eb298e88106dc73939dd
    resource: repo://tools/verify-fulfillment-examples.mjs
generated: { by: "pi", at: "2026-12-07T05:09:43.050Z" }
---

# 统一 CLI 与分层验收工作流

静态检查、接口兼容性、黑盒 HTTP 验收与 OpenAPI 契约模糊测试各自验证不同契约层。统一入口 `evidence` 通过 `cac` 注册 `init`、`check`、`compile`、`inspect`、`lineage`、`story`、`export`、`test` 和 `diff`；执行 `diff` 前须先 `pnpm api:setup`。

---

## 1. 从模型导出 OpenAPI、Acceptance v15 与受管工作流

```bash
pnpm exec nx build cli
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

- **导出与校验（`export.ts`）**：`evidence export` 读取 `.evidence/config.json` 与 `delivery/selection.json`，默认调用 `renderDeliverables` 编译 OpenAPI 3.1（含上下文切片、`--deployment-overlay` 部署分组与 `hypermediaFormat: 'hal' | 'hal-forms'`）、**v15 验收套件**（`.evidence/acceptance/evidence-acceptance.json` 及可选 Bruno 调试集合 `00-smoke` / `10-happy-path` / `20-authored-neg` / `30-derived-neg`）及 **3 份受管 GitHub Workflows**；编译全部通过后再原子替换目标目录。`--verify` 做精确字节比对（报告 `MISSING`/`MODIFIED`/`EXTRA`），不写入也不跟随符号链接；`--only-unblocked` / `--watch` 仅同步上下文草稿，不代表发布。
  - **刷新 Bruno 集合**：派生负向阶段在 Bruno 中显示为 **Derived negative**。运行 `evidence export --bruno` 会用 `30-derived-neg/` 替换旧的生成目录，不保留旧路径；HTTP 验收仍使用 `--tier derived_negative`。
  - **工作区入口**：按需读 `.evidence/INDEX.md`。根 `AGENTS.md` 与已有的 `CLAUDE.md` 仅同步 Evidence 区块，区块外字节不变；`--verify` 仅校验区块内容。`delivery.agentsMd: false` 或 `--no-agents-md` 跳过两者，不影响总索引。
  - **Bruno 契约索引**：启用 Bruno 同时生成 `.evidence/acceptance/index/`；`--no-bruno` 保留并跳过已有集合及其索引的校验。重新导出可清理废弃产物。
- **Acceptance v15 编译（`projectSuite.ts` & `compiler/types.ts`）**：
  - 将故事按标准阶段划分为 **`smoke`**（每个入口 Context 自动优选同步且步骤最短的一条主流程）、**`happy`**、**`authored_negative`** 与 **`derived_negative`**（由 `deriveNegativeFlows` 自动派生 `auth.forbidden_role`、`input.missing_required`、`input.forbidden_field`、`state.duplicate_singleton`、`state.breach_not_open`）。
  - 编排顺序保证祖先流程永远先于派生/分叉子流程，同深度下同步优先于异步轮询，同时输出对 API Network `transition` 与 `breach` 边的 `networkCoverage` 统计。
- **离线故事放映**：`evidence story` 与桌面端（`story.load` / `useStoryPlayback`）共用 `flowStoryProjector`，离线按 `basedOn` 与业务时点渲染步骤叙事文案（优先展示手写 `narration`，缺省按事实模板生成）。

---

## 2. 从 Bruno 契约索引定位变更

从 `.evidence/INDEX.md` 进入 `.evidence/acceptance/index/manifest.json`。清单记录公共协议、种子与只读领域路由、切片摘要及依赖、验收门禁。按 `sliceKey` 读一张 `index/slices/<sliceKey>.json`；卡片给出 POST 与规范 GET、规则、因果前驱、唯一槽位、能力和部署归属，不规定后端开发顺序。

按切片键比较新旧 `digest`，再沿反向 `dependsOn` 查受影响下游。执行这些切片的 `bruno.prefixCommand` 与 `bruno.inPlaceDerived[].command`，独立 flow 之间重置或隔离账本。前缀未覆盖规范 GET 时单独检查该读取；失败时查 `index/triage.json`，发布时跑 `gates.full` 与 `export --verify`。

---

## 3. 分层 HTTP 验收（`test.ts` & `runner/`）

```bash
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --json
```

- **Tier 屏障与失败谱系剪枝**：执行器将每条 flow 映射为独立的 Playwright API 测试，按 Tier 项目依赖完成阶段屏障；`--concurrency` 控制并发，`smoke` 默认失败后跳过下游阶段，可用 `--bail` / `--no-bail` 覆盖。失败的祖先会剪枝选中的后代分支。
- **门禁、范围与漂移检查（`runner/index.ts`、`runner/playwright/flowSteps.ts`、`suite/selection.ts`）**：
  - 全局模式先 `HEAD` 探活（不要求私有健康检查端点），限定 `--scope` 可切片部署单元并通过 `--stub-map` 为外部前提对接 HTTP Stub。
  - `--gate regression | dod` 配合 `--baseline-workspace` 分别执行全量基线或新增/语义变动（含 `dod` 标签）流程，有基线的 DoD 无增量时允许空成功；`--tier` 与 `--rule` 可精准筛选派生防御规则。
  - 响应依据发布的 OpenAPI 或套件响应 Schema 检查契约漂移（默认阻断，仅 `--allow-drift` 可降级报告而不豁免业务断言）；`--allow-pending` 仅限 DoD（不放行执行故障或未豁免漂移）；`--write-reports` 输出 JSON/Markdown/JUnit 三种报告。
  - `--as-of <UTC>` 仅覆盖出站 `x-evidence-asof` 请求时钟，不重写编译期期望断言。

---

## 4. Schemathesis 契约模糊测试

项目的受管工作流直接调用 `schemathesis/action@v3` 检查发布契约。仓库示例可用 `pnpm examples:fuzz` 通过 `uvx` 启动固定版本的 Schemathesis 并以本地 Prism mock 校验契约。

---

## 5. 生成式 CI 工作流（`githubWorkflows.ts`）

`renderGithubWorkflows` 输出 3 份可独立演进的受管工作流（GitLab 参考模板见 `templates/ci/evidence-ci.gitlab-ci.yml`）：

1. **`evidence-contract-gate.yml`**：PR/Push 执行静态 `evidence check` 与 `evidence export --verify`，PR 时拉取 base SHA 对未删上下文逐一运行 `oasdiff` 检查兼容性并拒绝擅自删减已发布上下文。
2. **`evidence-acceptance.yml`**：按拆分阶段门禁编排——PR DoD 模式先跑 `--tier smoke --bail` 烟雾门禁再跑 DoD 其余 Tier，常规模式拆分 Authored Tiers（`smoke`/`happy`/`authored_negative`）与 `derived_negative` Tier；全量或 regression 成功且无 `--tier`/`--scope` 切片时再联动 `contract-fuzz`。
3. **`evidence-contract-fuzz.yml`**：调用 `schemathesis/action@v3` 对发布契约执行请求，上传 JSON 摘要与 JUnit XML 制品。

---

## 6. 相关页面

- [快速开始与任务导航](../quickstart.md)
- [API 投影与 OpenAPI 契约](../contracts/api-projection.md)
- [交付路由、超媒体与契约差异](../contracts/delivery-routes-and-diff.md)
- [构建、打包与维护](../operations/build-and-package.md)
- [测试边界与验证策略](../testing/verification-strategy.md)
