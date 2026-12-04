## Summary & Motivation / 改动摘要与动机

<!-- Explain what changed, why it is needed, and link any related Issue (e.g. Closes #123). -->
<!-- 说明改动内容、动机及关联 Issue。 -->

## Verification / 验证记录

<!-- List the exact commands executed after your final edit and their scope/results. -->
<!-- 列出最后一次修改后实际执行的验证命令及结果。 -->

```sh
# Examples:
# pnpm check
# pnpm test
# pnpm nx build cli && pnpm examples:verify
# pnpm docs:build
```

## Checklist / 提交检查清单

- [ ] Code changes pass targeted `pnpm check` / `pnpm test` without weakening assertions. / 代码改动通过相关检查与测试。
- [ ] User-facing CLI, DSL, desktop, AI/MCP, or telemetry changes are synced across `apps/docs/` (both `/` and `/en/`), `README*.md`, and affected `examples/`. / 对外能力变更已同步双语文档站、README 与受影响案例。
- [ ] Model or contract projection changes are re-exported and pass `pnpm examples:verify`. / 模型或投影变更已重新导出并通过 `examples:verify`。
- [ ] Prompt, model, or Pi runtime changes include corresponding `libs/evidence-evals` evaluation results. / 提示词、模型或 Pi 运行时变更已附 `evals` 结果。
- [ ] Confirmed no API keys, confidential contracts, or private source material were committed. / 已确认未提交密钥、真实合同或私有资料。
