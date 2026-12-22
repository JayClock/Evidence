## Summary & Motivation / 改动摘要与动机

<!-- Explain the change and why it matters. / 说明改动和动机。 -->

## Related issues / 关联任务

<!-- For a completed task targeting main, write Closes #123. Use Refs #100 for its roadmap parent or partial work. Replace the examples with actual numbers. -->
<!-- 面向 main 的 PR 用 Closes #123 关闭已完成的子任务，用 Refs #100 引用路线图父项或未完成的任务。请替换为实际编号。 -->

## Verification / 验证记录

<!-- Map results to the issue's acceptance criteria. Include commands run after the final edit and any gaps. -->
<!-- 对照 Issue 验收标准，列出最后一次修改后的验证命令、结果和未覆盖范围。 -->

```sh
# Examples:
# pnpm check
# pnpm test
# evidence export --verify
# pnpm docs:build
```

## Checklist / 提交检查清单

- [ ] Code changes pass targeted `pnpm check` / `pnpm test` without weakening assertions. / 代码改动通过相关检查与测试。
- [ ] User-facing CLI, DSL, desktop, AI/MCP, or telemetry changes are synced across `apps/docs/` (both `/` and `/en/`), `README*.md`, and affected example repositories. / 对外能力变更已同步双语文档站、README 与受影响案例。
- [ ] Affected workspaces were re-exported and verified with their pinned CLI. Example snapshot results and application acceptance results are linked when run. / 已用固定版本的 CLI 重新导出并验证受影响的工作区。已执行的案例快照与应用验收附结果链接。
- [ ] Prompt, model, or Pi runtime changes include corresponding `libs/evidence-evals` evaluation results. / 提示词、模型或 Pi 运行时变更已附 `evals` 结果。
- [ ] Confirmed no API keys, confidential contracts, or private source material were committed. / 已确认未提交密钥、真实合同或私有资料。
