# @evidence-poc/evidence-schema

FM v10 通用 AST 类型、Zod v4 运行时校验、静态语义检查、只读领域查询与 JSON Schema 契约（`platform:universal`）。

完整文档：[`apps/docs/libraries/evidence-schema.md`](../../apps/docs/libraries/evidence-schema.md) · [English](../../apps/docs/en/libraries/evidence-schema.md)

Zod v4 为唯一实现：JSON 数据比较使用 `equalJsonData()`，FM 时间戳使用 `TimestampSchema`。不提供旧导出的别名。

修改契约后运行 `pnpm schemas:generate` 重新生成 `schemas/*.schema.json`；测试会检查生成产物是否同步。

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-schema
```
