# @evidence-poc/evidence-model-core

只读领域内核（`platform:universal`）：纯内存 `DomainGraph`、`FmCheckReport` v6、关键数据与血缘、诊断契约和索引、静态故事投影、结构差异及模型文件编解码。

履约回放、交付寻址与 What-If 推演见 [`evidence-fulfillment`](../evidence-fulfillment/README.md)；算子、编辑会话与补丁事务见 [`evidence-model-session`](../evidence-model-session/README.md)。

完整文档：[`apps/docs/libraries/evidence-model-core.md`](../../apps/docs/libraries/evidence-model-core.md) · [English](../../apps/docs/en/libraries/evidence-model-core.md)

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-model-core
```
