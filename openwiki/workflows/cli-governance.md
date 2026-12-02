---
type: workflow
title: 统一 CLI 与双门禁验收工作流
description: 如何通过 CLI 将模型和 Story 导出为 HAL/HAL-FORMS、OpenAPI 和原生 HTTP 验收套件，并使用 Regression、DoD 与服务契约门禁。
tags: [cli, acceptance, governance, bruno, oasdiff, drift, ci]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-02T14:37:16.944Z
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
  - id: openwiki-source-e294dea08271a01c5abf94b7
    resource: repo://apps/cli/src/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-02a26c76270021edd7d42c0b
    resource: repo://apps/cli/tests/governance.e2e.spec.ts
  - id: openwiki-source-e9f3db93565f2ef43eb5bb8c
    resource: repo://apps/desktop/src/main/storyIpc.ts
  - id: openwiki-source-04b37141fc6924223b4b68e1
    resource: repo://libs/desktop/feature-story/src/state/useStoryNarration.ts
  - id: openwiki-source-43eb7034377ae7c409649f49
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.spec.tsx
  - id: openwiki-source-5b1e821988cb8bec7b0ad433
    resource: repo://libs/evidence-acceptance/src/renderer/githubRenderer.ts
  - id: openwiki-source-cfb863e81258afec257b30c8
    resource: repo://libs/evidence-acceptance/src/runner/acceptanceRunner.ts
  - id: openwiki-source-706dba0858eef2721b63a216
    resource: repo://libs/evidence-acceptance/src/runner/driftInspector.ts
  - id: openwiki-source-1164bba3f35a63816bbf039c
    resource: repo://libs/evidence-acceptance/src/runner/httpRunner.ts
  - id: openwiki-source-a2d80ddb56c0c51c2eb2ba47
    resource: repo://libs/evidence-acceptance/src/runner/suiteSelection.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-3835794d59c54a34f91612aa
    resource: repo://libs/evidence-agent/src/story/storyContinuity.ts
  - id: openwiki-source-fa38c71722f723d8640319b9
    resource: repo://libs/evidence-agent/src/story/storyNarrator.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-c22dc8548266abcfb6970baf
    resource: repo://templates/ci/evidence-ci.gitlab-ci.yml
  - id: openwiki-source-7c69eb298e88106dc73939dd
    resource: repo://tools/verify-fulfillment-examples.mjs
generated: { by: "pi", at: "2026-12-02T14:10:14.441Z" }
---

# 统一 CLI 与双门禁验收工作流

静态检查、可发布契约比较和真实 HTTP 验收是三件不同的事。CLI 用 cac 挂载共享库，不重复实现领域校验。先安装依赖、构建 CLI；需要比较 API 时另外运行 `pnpm api:setup`。

## 从模型到可审查产物

`evidence` 从当前目录向上发现工作区，或接受 `--workspace`；`diff` 接受两条工作区或契约路径，`--service` 限定已发布服务。以下命令可使用仓库示例，不需要启动后端：

```bash
pnpm exec nx build cli
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation --no-ai
pnpm evidence export --workspace examples/commodity-rfp --verify
```

静态报告 v6 的 testExampleCount 计领域故事步骤，不计执行。`story --no-ai` 按声明的 basedOn 和业务时点投影叙事；有 AI 时 CLI 逐步润色，人工解释优先；桌面在当前步骤就绪后最多预取下一步，并按步骤事实及前情核对缓存。

export 默认生成 OpenAPI 3.1、服务契约与 Story 编译的验收 manifest，并可附生成 Bruno 调试集合与受管 GitHub workflows。`--openapi` 或 `--tests` 限定产物；`--no-bruno` 省略调试集合，`--hypermedia hal-forms` 切换默认 HAL。成功编译后用同级暂存目录替换 release 和 acceptance 树。`--verify` 使用同样格式只比较精确字节，报告缺失、改动或额外文件，不写入或跟随输出里的符号链接。`--only-unblocked` / `--watch` 是按 Context 同步草稿，不表示发布。

## 对真实后端执行验收

```bash
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --json
```

TEST_URL 应是实现该契约的测试后端。test 读取验收 manifest，用 Node 原生 HTTP 执行步骤、捕获模型驱动的地址和实例数据，并按响应契约校验 Schema；不执行仓库中的 Bruno 脚本。全局模式先 HEAD 探活，限定 `--scope` 时可以让外部服务使用 stub map 或契约 stub。`--as-of` 只替换请求测试时钟，不重新编译期望，也不能用作生产可信时钟。

Regression 与 DoD 有基线时分别执行基线场景和当前新增或语义变化的场景；没有基线按标签选择。`--filter` / `--tag` 选择整体流程；显式 scope 可切片。只有基线 DoD 无筛选且没有增量时才可返回空成功（未执行）。默认 Schema 漂移阻断，`--allow-drift` 只把漂移降成报告，不豁免业务断言。`--allow-pending` 仅限 DoD，不能覆盖执行错误或未豁免的漂移，pending 仍是 passed=false。`--write-reports` 从同次执行写 JSON/Markdown/JUnit。

## CI 与兼容基线

输出的合同 workflow 执行 check 和 export --verify；PR 检出 base SHA，对各已发布服务调用 oasdiff、检查删除的服务契约。生成的另一份工作流由调用者传入已部署 URL，也可传 scope、gate、并发和 stub map。框架仓库 CI 只读校验教学样例，不为后端伪造绿灯。GitLab 契约验证模板在 templates/ci。

代表测试：CLI export 的先算后写与精确字节，suiteSelection 的双门禁与空 DoD，HTTP runner 在本地测试后端的失败传播，githubRenderer 的可复用工作流和服务矩阵。

相关：[快速开始](../quickstart.md) · [API 投影](../contracts/api-projection.md) · [契约差异](../contracts/delivery-routes-and-diff.md) · [测试地图](../testing/verification-strategy.md)
