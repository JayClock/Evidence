# @evidence-poc/evidence-mcp

将运行中的桌面工作台投影为 stdio MCP 服务，提供本地权限隔离 IPC 桥接与统一工具集（`platform:node`）。

模型工具注册表位于 [`src/server/modelTools.ts`](src/server/modelTools.ts)，由 [`src/server/toolset.ts`](src/server/toolset.ts) 接入 MCP。注册表先校验入参，再向宿主提交单批事务；授权、持久化与撤销仍由宿主负责。

完整文档：[`apps/docs/libraries/evidence-mcp.md`](../../apps/docs/libraries/evidence-mcp.md) · [English](../../apps/docs/en/libraries/evidence-mcp.md)

```sh
pnpm nx run-many -t build,test,typecheck,lint -p evidence-mcp
```
