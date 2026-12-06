---
type: architecture
title: ACP Agent 与 Pi Harness
description: 桌面如何启动 ACP 客户端、选择内置 Pi（--acp-builtin）或外部 CLI、经 MCP 授权并提交画布补丁、路由 What-If 负向场景，以及如何恢复会话。
tags: [agent, pi-sdk, session, tools, prompts, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-892ceba004cc3d71e8569d3d
    resource: repo://apps/desktop/src/main/agentEventReplay.ts
  - id: openwiki-source-28a71bf83b4a4fcde60bbcfd
    resource: repo://apps/desktop/src/main/agentIpcHandlers.spec.ts
  - id: openwiki-source-f85ce0e3a462797434d822a8
    resource: repo://apps/desktop/src/main/agentIpcHandlers.ts
  - id: openwiki-source-fe198b09c0b1eeb6a6ebe4d9
    resource: repo://apps/desktop/src/main/agentRuntime.spec.ts
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-bac6e4737fa193d3a8a82a82
    resource: repo://apps/desktop/src/main/ai/aiConfigService.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-0b7892a5f0d44bbaaa6bd71c
    resource: repo://apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx
  - id: openwiki-source-dbcb6fd8115f60f51fbc6d88
    resource: repo://libs/desktop/feature-agent/src/state/useAgentConversation.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-9d54a30ae7fe8603951dd3dd
    resource: repo://libs/evidence-agent/src/browser.ts
  - id: openwiki-source-0f0434c34c67a4002596a16f
    resource: repo://libs/evidence-agent/src/client/streamEvents.ts
  - id: openwiki-source-bb16917d8bc9b02acdc1a5fd
    resource: repo://libs/evidence-agent/src/harness/mcpToPiTools.ts
  - id: openwiki-source-efc8d5149d7a4d0a1b8154f5
    resource: repo://libs/evidence-agent/src/harness/piAcpHarnessAgent.ts
  - id: openwiki-source-1c67fed1db077d0e39bb80ad
    resource: repo://libs/evidence-agent/src/index.ts
  - id: openwiki-source-33a4689fd1cb30afc9ffe89b
    resource: repo://libs/evidence-agent/src/prompts/modeling.ts
  - id: openwiki-source-f8003381a11b670e15d29c4c
    resource: repo://libs/evidence-agent/src/prompts/workflow.ts
  - id: openwiki-source-893e3f1364c0612bbc00b354
    resource: repo://libs/evidence-agent/src/story/whatIfFocusContext.ts
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
  - id: openwiki-source-bbf79e218d6aafb73b87b3af
    resource: repo://libs/evidence-model-core/src/mutations/evidenceGrowth.ts
  - id: openwiki-source-f3dd6cff8734842de5630223
    resource: repo://libs/evidence-tools/src/index.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# ACP Agent 与 Pi Harness

桌面主进程是 ACP 客户端：`AiConfigService.resolveLaunchSpec` 按配置选择内置 Pi（通过 `headless.ts --acp-builtin` 与 `ELECTRON_RUN_AS_NODE=1` 启动独立子进程）或外部 ACP CLI。所有建模读写作均通过宿主注入的 `evidence-mcp` 完成。建模或导入时，助手为新增或修改的故事步骤随事实写入中文 `narration`；记录 What-If 异常时，除 `record_breach_outcome` 违约分支外，还可通过 `fork_story(kind: "negative")` 将已确认拒签写入负向分支故事，并与同一轮模型改动一起进入画布审阅和撤销历史。

## 配置、会话与恢复

主进程在首次 `prompt` 时延迟连接 ACP 并按配置决定子进程参数与是否开启 MCP 透传。同一编辑器复用活跃会话；切换模型配置或执行取消/重置（`resetModel`）时会中断并清理旧客户端，包括仍在握手打开中的会话（`opening`）。桌面按工作区 `.evidence/cache/sessions` 隔离会话目录，并以 `BUILTIN_AGENT_ID` 或外部命令的规范 JSON SHA-256 指纹持久化可恢复的 ACP 会话 ID（`acp-<resumeKey>.json`）。内置 Harness 动态加载 `@earendil-works/pi-coding-agent`，使用 `SessionManager` 创建或重开同工作区会话并在 `session/load` 时逐条重放用户/助手/思考/工具事件；renderer 不持有运行时凭据。

## 指令、工具与权限

内置 Harness（`createPiAcpHarnessAgent`）用 `systemPromptFor` 组装 `EVIDENCE_SYSTEM_PROMPT`，通过 `SettingsManager.inMemory()` 与资源加载开关禁用自动发现的 skills、扩展、提示模板、主题和上下文文件，同时以 `noTools: 'builtin'` 屏蔽 Pi 内置工具，仅绑定客户端传入的 MCP server 工具（外部 CLI 则由各自运行时负责）。向工具提交的载荷由共享 MCP Zod schema 校验，写操作经宿主提交 guarded JSON Patch；`agentIpcHandlers` 保证规范化项目路径只存在一个写流 owner，销毁编辑窗口即释放 runtime。

在画布全局或对象/关系选区发起访谈时，本轮 `selection` 与焦点在 `prompt` 开始时固定；What-If 从实时 `DomainGraph` 重建 `buildWhatIfFocusContext`。记录违约分支时，宿主强制锁定 `whatIf.forkSource` 与触发时点下界并保留首步 `narration` 与确认字段；对不依赖内置 system prompt override 的外部 ACP CLI，主进程在非只读轮次把意图路由（`INTENT_ROUTING_INSTRUCTIONS`）、故事入口（`STORY_ENTRY_INSTRUCTIONS`）和步骤旁白指令（`STORY_NARRATION_INSTRUCTIONS`）拼入请求前缀。`WHAT_IF_PROMPT` 与 `SERVER_INSTRUCTIONS` 明确区分履约补偿/终极救济（`record_breach_outcome`）与直接拒签（`fork_story` `kind: "negative"`，对应 `verdict.attempts`）。

内置或外部 ACP 的 `canUseTool` 将写工具限定在活跃且未中止、非只读、匹配当前 `sessionToken` 的轮次内；`session/prompt` 期间，Pi 更新（含思考、文本、工具执行及用量与 `TURN_TRACE_NOTIFICATION`）经 IPC 流式推送并在轮次结束后由 `AgentEventReplay` 补齐遗漏事件。

## 镜像、事务与验收

`notifyModelChanged` 拒绝不属于当前项目的快照、忽略等于或低于当前 `revision` 的旧快照，仅保留首个 `baseDocument`，并在文档更新后清除过期的 `latestReport`。`runSensors` 仅在序列号、项目生命周期和实时快照仍未变化且未中止时发布报告。主进程写入前在 `commitMcpPatch` / `requestSessionPatch` 校验 `revision` 与轮次状态；只有文档确实发生变更时才递增 `revision` 并向 renderer 广播 `PatchTransaction`（不等待 renderer IPC 确认），即使轮次中途报错已提交事务仍随 `AgentPromptResult.transactions` 返回。renderer（`useEditorModeling` + `usePatchReview`）按轮汇总涉及节点与边供对话内审阅卡定位，确认保留后并入 `ModelSession` 撤销栈。

代表测试：

- `apps/desktop/src/main/agentRuntime.spec.ts`：覆盖延迟握手、焦点固定、会话复用与凭据/只读拒绝、配置变更时销毁并发开启中的客户端、传感器基线与过期结果丢弃，以及 What-If 分支起点锁定与早于触发时点的 `asOf` 拒绝。
- `apps/desktop/src/main/agentIpcHandlers.spec.ts`：覆盖单 owner 写流隔离、即时发布事务无需等待 renderer 确认，以及失败轮次仍返回已提交事务。
- `libs/evidence-mcp/src/server/toolset.spec.ts` 与 `apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx`：分别覆盖共享模型工具 schema/补丁校验与带步骤旁白的画布审阅集成流。

相关：[MCP 工具与桌面桥](./mcp-integration.md) · [建模轮次、工具分组与反馈归属](./turn-observability.md) · [原生传感器与阶段门禁](./sensor-orchestration.md) · [资料导入与对话内审查](../desktop/ingestion-and-patch-review.md)
