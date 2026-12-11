# @evidence/acceptance

Node.js 环境下的 HTTP 验收清单、Bruno 集合与 Arazzo 1.1 渲染、Playwright API 执行、Prism 响应漂移检查、Regression/DoD 双门禁与原生 `oasdiff` 契约比对。

纯内存验收编译见 [`evidence-acceptance-compiler`](../evidence-acceptance-compiler/)；工作区交付与受管工作流见 [`evidence-delivery-pipeline`](../evidence-delivery-pipeline/)。

完整文档：[`apps/docs/libraries/evidence-acceptance.md`](../../apps/docs/libraries/evidence-acceptance.md) · [English](../../apps/docs/en/libraries/evidence-acceptance.md)

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-acceptance
```
