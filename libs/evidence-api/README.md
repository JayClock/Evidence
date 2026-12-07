# @evidence-poc/evidence-api

交付路由、逻辑上下文拓扑、HAL / HAL-FORMS 超媒体网络与零扩展 OpenAPI 3.1 投影（含 `./delivery` 浏览器安全子入口）。

完整文档：[`apps/docs/libraries/evidence-api.md`](../../apps/docs/libraries/evidence-api.md) · [English](../../apps/docs/en/libraries/evidence-api.md)

`schemas/` 由 `src/schemas/` 中的 Zod 契约生成；修改后运行 `pnpm schemas:generate`。

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-api
```
