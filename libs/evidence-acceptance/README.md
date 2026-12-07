# @evidence-poc/evidence-acceptance

v16 HTTP 验收编译（故事 DAG、规则反例与自动派生校验）、Playwright API 执行、Prism 响应漂移检查、Regression/DoD 双门禁与原生 `oasdiff` 契约比对。CI 使用官方 oasdiff 与 Schemathesis Actions。

完整文档：[`apps/docs/libraries/evidence-acceptance.md`](../../apps/docs/libraries/evidence-acceptance.md) · [English](../../apps/docs/en/libraries/evidence-acceptance.md)

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-acceptance
```
