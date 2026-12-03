---
type: architecture
title: ACP Agent 与 Pi Harness
description: 桌面如何启动 ACP 客户端、选择内置 Pi 或外部 CLI、经 MCP 授权并提交画布补丁，以及如何恢复会话。
tags: [agent, pi-sdk, session, tools, prompts, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-03T04:06:32.267Z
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
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
  - id: openwiki-source-bbf79e218d6aafb73b87b3af
    resource: repo://libs/evidence-model-core/src/mutations/evidenceGrowth.ts
  - id: openwiki-source-f3dd6cff8734842de5630223
    resource: repo://libs/evidence-tools/src/index.ts
generated: { by: "codex", at: "2026-12-03T04:06:32.267Z" }
---

# ACP Agent 与 Pi Harness

桌面是 ACP 客户端：内置 Pi 作为独立的 ACP 子进程运行，也可选择外部 ACP CLI。建模工具通过 MCP 提供。建模或导入时，当前助手为新增或修改的故事步骤随事实写入 `narration`。旁白与同一轮模型改动一起接受画布审阅和撤销。

## 配置、会话与恢复

主进程首次提示才连接 ACP，根据配置决定子进程命令与是否传递 MCP。一个编辑器复用会话，配置替换会取消并清理旧会话；打开过程中取消同样会释放客户端。桌面按项目隔离会话目录，按内置 Agent 标识或外部命令指纹存储可恢复的 ACP 会话 ID。内置 Harness 动态加载 Pi SDK，用 SessionManager 在对应工作区和会话目录中创建或重开记录，并重放历史；renderer 不持有运行时凭据。

## 指令、工具与权限

内置 Harness 使用 Evidence 建模指令，不加载自动发现的 skills、扩展、提示模板、主题和上下文文件。禁用 Pi 内置工具，只从客户端声明的 MCP server 取工具；外部 ACP CLI 的能力不由内置 Harness 保证。向工具提交的表单由共享 MCP schema 校验，模型写入走 guarded patch，不能直接写模型目录。

在画布全局或对象选区发起访谈时，当前 focus 在本轮固定；What-If 从实时模型取故事上下文。记录违约分支时，主进程锁定当前分叉起点，并保留助手提交的分支首步旁白。ACP 更新经 IPC 投影为文本、思考和工具状态，提示结束时重放漏收的事件。一次性批准同工具名和输入匹配，未经 ACP 请求授权的工具写入仍由宿主请求批准；取消或只读访谈不提交。

## 镜像、事务与验收

规范化项目路径只允许一个写流 owner；关闭该窗口释放运行时。主进程拒绝外部项目、忽略旧 revision、保留首个基线；传感器结果过时不发布。写入前比较 revision；只在文档实际变化时推进 revision 并发布事务，不等待 renderer 确认，已经提交的变更随本轮结果返回。renderer 按轮汇总，在会话线程内展示变更和定位入口。保留后进入撤销历史和持久化队列。

代表测试：ACP 假进程验证握手超时和稀疏工具事件；Pi Harness 联测 MCP 权限、取消与历史重放；桌面 runtime 覆盖会话复用、一次性批准、只读、过期报告及 What-If 焦点，IPC 测试验证 owner 隔离及失败轮次仍返回已提交事务。

相关：[MCP](./mcp-integration.md) · [传感器](./sensor-orchestration.md) · [导入与审查](../desktop/ingestion-and-patch-review.md)
