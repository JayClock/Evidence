---
type: workflow
title: 统一 CLI 与分层验收工作流
description: 解析统一 evidence CLI（含 check/export/test/fuzz/diff/story）在 Acceptance v14 下的 Tier 屏障执行、派生负向流、Schemathesis Fuzz 与生成式 GitHub 工作流门禁。
tags: [cli, acceptance, tiers, negative-flows, fuzz, schemathesis, governance, bruno, oasdiff, ci]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T00:59:31.371Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-fd189a15e19db91275487e84
    resource: repo://apps/cli/src/commands/export.spec.ts
  - id: openwiki-source-0665c978968bd863d445c79a
    resource: repo://apps/cli/src/commands/export.ts
  - id: openwiki-source-b0f3bd7883adc4051b167434
    resource: repo://apps/cli/src/commands/fuzz.ts
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-97029bfc63aaa8f0d97e713c
    resource: repo://apps/cli/src/commands/test.ts
  - id: openwiki-source-6a69f183c90177cfe37773cb
    resource: repo://apps/cli/src/commands/verifyDeliverables.ts
  - id: openwiki-source-e294dea08271a01c5abf94b7
    resource: repo://apps/cli/src/model.ts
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
  - id: openwiki-source-8efaac77402364258e3e4d4a
    resource: repo://libs/evidence-acceptance/src/fuzz/schemathesisRunner.ts
  - id: openwiki-source-49c62f3ade6c768711f1ac2a
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/brunoRenderer.ts
  - id: openwiki-source-32bba0fdc774de635736b702
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/planProtocol.ts
  - id: openwiki-source-25ac3bcf0690b0e7a81c416a
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/planRenderer.spec.ts
  - id: openwiki-source-90d3d1e9864b39b456cacb41
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/planRenderer.ts
  - id: openwiki-source-b2b6bd8dc23c144f9497eba7
    resource: repo://libs/evidence-acceptance/src/renderers/githubWorkflows.ts
  - id: openwiki-source-13c229acad31975e3c8c7715
    resource: repo://libs/evidence-acceptance/src/renderers/suiteRenderer.ts
  - id: openwiki-source-bd45758e3aa65375beeefe5b
    resource: repo://libs/evidence-acceptance/src/runner/concurrency.ts
  - id: openwiki-source-706dba0858eef2721b63a216
    resource: repo://libs/evidence-acceptance/src/runner/driftInspector.ts
  - id: openwiki-source-985c71f729f215a89181cc71
    resource: repo://libs/evidence-acceptance/src/runner/flowExecutor.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-bdcee22ff83fec4b08c699a4
    resource: repo://libs/evidence-acceptance/src/suite/selection.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-c22dc8548266abcfb6970baf
    resource: repo://templates/ci/evidence-ci.gitlab-ci.yml
  - id: openwiki-source-7c69eb298e88106dc73939dd
    resource: repo://tools/verify-fulfillment-examples.mjs
generated: { by: "pi", at: "2026-12-07T00:59:31.371Z" }
---

# 统一 CLI 与分层验收工作流

静态检查、开放接口兼容性对比、黑盒 HTTP 分层验收以及 OpenAPI 契约 Fuzz 各自验证不同契约层。统一入口 `evidence`（`apps/cli/src/router.ts`）通过 `cac` 组合共享库（`init`、`check`、`compile`、`inspect`、`lineage`、`story`、`export`、`test`、`fuzz`、`diff`），确保所有静默与交互路径共用同一份模型和校验实现；执行 `diff` 前须先 `pnpm api:setup`，执行 `fuzz` 前须先 `pnpm fuzz:setup`。

---

## 1. 从模型导出 OpenAPI、Acceptance v14 与受管工作流

```bash
pnpm exec nx build cli
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

- **导出与校验（`export.ts`）**：`evidence export` 读取 `.evidence/config.json` 与 `delivery/selection.json`，默认调用 `renderDeliverables` 编译 OpenAPI 3.1（含上下文切片、`--deployment-overlay` 部署分组与 `hypermediaFormat: 'hal' | 'hal-forms'`）、**v14 验收套件**（`.evidence/acceptance/evidence-acceptance.json` 及可选 Bruno 调试集合 `00-smoke` / `10-happy-path` / `20-authored-neg` / `30-derived-neg`）及 **3 份受管 GitHub Workflows**；编译全部通过后再原子替换目标目录。`--verify` 做精确字节比对（报告 `MISSING`/`MODIFIED`/`EXTRA`），不写入也不跟随符号链接；`--only-unblocked` / `--watch` 仅同步上下文草稿，不代表发布。
  - **刷新 Bruno 集合**：派生负向阶段在 Bruno 中显示为 **Derived negative**。运行 `evidence export --bruno` 会用 `30-derived-neg/` 替换旧的生成目录，不保留旧路径；HTTP 验收仍使用 `--tier derived_negative`。
  - **同源开发队列**：启用 Bruno 同时生成 `PLAN.md` 与 `plan/`。`export --verify` 会报告缺少这些文件；关闭 Bruno 时不比较或覆盖这些文件。旧集合需要重新导出，不能由开发侧脚本重建队列。
- **Acceptance v14 编译（`projectSuite.ts` & `compiler/types.ts`）**：
  - 将故事按标准阶段划分为 **`smoke`**（每个入口 Context 自动优选同步且步骤最短的一条主流程）、**`happy`**、**`authored_negative`** 与 **`derived_negative`**（由 `deriveNegativeFlows` 自动派生 `auth.forbidden_role`、`input.missing_required`、`input.forbidden_field`、`state.duplicate_singleton`、`state.breach_not_open`）。
  - 编排顺序保证祖先流程永远先于派生/分叉子流程，同深度下同步优先于异步轮询，同时输出对 API Network `transition` 与 `breach` 边的 `networkCoverage` 统计。
- **离线故事放映**：`evidence story` 与桌面端（`story.load` / `useStoryPlayback`）共用 `flowStoryProjector`，离线按 `basedOn` 与业务时点渲染步骤叙事文案（优先展示手写 `narration`，缺省按事实模板生成）。

---

## 2. 按 Bruno 队列实现后端

在业务项目根目录读 `.evidence/acceptance/PLAN.md`，再从 `plan/index.json` 载入公共契约与有序队列。每次只读当前任务：`T00` 是共享底座，存在种子时追加 `T01`；其后每个 `S*` 实现单个 POST 与规范 GET；最后执行 `G99` 分层命令。切片中的因果前驱、唯一槽位、能力契约、缓存头与可选的部署归属来自交付投影，Bruno 前缀与派生命令共用集合的路径分配。`.evidence/` 只读，技术选型留在业务仓库。

执行当前任务的 `bruno.prefixCommand` 与 `bruno.inPlaceDerived[].command`，独立 flow 之间重置或隔离账本。前缀未覆盖规范 GET 时单独检查该读取；只有失败时加载 `plan/triage.json`。

---

## 3. 分层 HTTP 验收（`test.ts` & `runner/`）

```bash
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --json
```

- **Tier 屏障与失败谱系剪枝（`concurrency.ts`）**：`runHttpFlows` 按 `stages` 逐 Tier 执行（完成当前 Tier 再进入下一 Tier），并在每个 Tier 内按 `--concurrency` 并发执行；`smoke` 阶段默认开启 `bailOnFailure`（失败即跳过后续 Tier，`--bail` / `--no-bail` 可全局覆写）。无论上游祖先流程在本轮被选中还是被 `--filter`/`--tag`/`--tier` 裁掉，一旦**任一祖先流程失败，其全部下游子分支立即剪枝跳过**（`upstream failed`）。
- **门禁、范围与漂移检查（`runner/index.ts` & `flowExecutor.ts` & `suite/selection.ts`）**：
  - 全局模式先 `HEAD` 探活（不要求私有健康检查端点），限定 `--scope` 可切片部署单元并通过 `--stub-map` 为外部前提对接 HTTP Stub。
  - `--gate regression | dod` 配合 `--baseline-workspace` 分别执行全量基线或新增/语义变动（含 `dod` 标签）流程，无增量时仅纯 DoD 允许空成功；`--tier` 与 `--rule` 可精准筛选派生防御规则。
  - 每个响应经 `driftInspector` 对照 JSON Schema 检查结构漂移（默认阻断，仅 `--allow-drift` 可降级报告而不豁免业务断言）；`--allow-pending` 仅限 DoD（不放行执行故障或未豁免漂移）；`--write-reports` 输出 JSON/Markdown/JUnit 三种报告。
  - `--as-of <UTC>` 仅覆盖出站 `x-evidence-asof` 请求时钟，不重写编译期期望断言。

---

## 4. Schemathesis 契约 Fuzz（`fuzz.ts` & `schemathesisRunner.ts`）

```bash
pnpm fuzz:setup
pnpm evidence fuzz --workspace examples/commodity-rfp --target "$TEST_URL" --seed 42 --junit fuzz.xml --json
```

`evidence fuzz` 调用固定版本的独立 `Schemathesis` CLI（不依赖 shell 拼接，通过临时 `schemathesis.toml` 自动对 `authorization`/`cookie` 与自定义请求头脱敏），扫描聚合或指定 `--context` 发布的 OpenAPI 3.1 契约，验证 `not_a_server_error`、`status_code_conformance`、`content_type_conformance` 与 `response_schema_conformance`，支持 `negative` / `all` 模式、`--seed`、`--max-examples`、`--junit` 与 JSON 摘要输出。

---

## 5. 生成式 CI 工作流（`githubWorkflows.ts`）

`renderGithubWorkflows` 输出 3 份可独立演进的受管工作流（GitLab 参考模板见 `templates/ci/evidence-ci.gitlab-ci.yml`）：

1. **`evidence-contract-gate.yml`**：PR/Push 执行静态 `evidence check` 与 `evidence export --verify`，PR 时拉取 base SHA 对未删上下文逐一运行 `oasdiff` 检查兼容性并拒绝擅自删减已发布上下文。
2. **`evidence-acceptance.yml`**：按拆分阶段门禁编排——PR DoD 模式先跑 `--tier smoke --bail` 烟雾门禁再跑 DoD 其余 Tier，常规模式拆分 Authored Tiers（`smoke`/`happy`/`authored_negative`）与 `derived_negative` Tier；全量或 regression 成功且无 `--tier`/`--scope` 切片时再联动 `contract-fuzz`。
3. **`evidence-contract-fuzz.yml`**：在 Python 3.12 + 缓存环境中执行 `pnpm fuzz:setup` 并运行 `evidence fuzz`，上传 JSON 摘要与 JUnit XML 制品。

---

## 6. 相关页面

- [快速开始与任务导航](../quickstart.md)
- [API 投影与 OpenAPI 契约](../contracts/api-projection.md)
- [交付路由、超媒体与契约差异](../contracts/delivery-routes-and-diff.md)
- [构建、打包与维护](../operations/build-and-package.md)
- [测试边界与验证策略](../testing/verification-strategy.md)
