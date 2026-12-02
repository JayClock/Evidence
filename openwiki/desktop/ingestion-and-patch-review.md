---
type: workflow
title: 资料导入与对话内审查
description: 资料如何交给空白画布的 AI 起草，以及授权后的模型变更如何按轮暂存、定位、保留或撤回。
tags: [ingestion, draft, blueprint, contract-clauses, patch-review, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-02T14:37:16.944Z
sources:
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-e7883d7e0923e51ae8b6bf50
    resource: repo://apps/desktop/src/preload/index.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-af477b8a3e3d3695b6300a12
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.spec.tsx
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-437dc6cc14c5a81494635153
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.spec.tsx
  - id: openwiki-source-4118fb8b792cfa64e27f061d
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.tsx
  - id: openwiki-source-c72f3ae3bdeedab3b69531aa
    resource: repo://libs/evidence-ingestion/src/compileDraft.ts
  - id: openwiki-source-bea3b070120987aa7086cae7
    resource: repo://libs/evidence-ingestion/src/draftSupport.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-02T14:10:14.441Z" }
---

# 资料导入与对话内审查

导入不再走独立的桌面读取、审稿、编译 IPC。Dashboard 创建空白项目，把原文交给普通画布 AI 建模；已批准的模型改动在画布暂存，用户在同一对话里决定保留或撤回。

## 从资料到空白画布

导入表单接受粘贴或本地文件，同一原文字段拒绝空内容。选择目录取消时保留原文；创建项目后若开窗失败，可以用原文重试，不重复创建。主进程给新窗口保存一次性的 initialPrompt，编辑器在画布和 AI 就绪且模型操作未被锁定后发起起草；若工作区已有业务对象则保留原文、请用户核对后再发。未生成新凭证时报告结果而不假装导入成功。

仓库仍有独立的 evidence-ingestion 库：协议分句、蓝图表格、文本读取与草稿编译可以在库内使用和测试，但不是上述 Dashboard 运行路径。编译器可重编 ID，并反复计算对象的可写性，报告因失去引用或根而不能落地的对象；不会编造缺少的履约方。

## 从工具授权到逐轮审查

工具权限是写入前的关口，线程的补丁卡是之后的整轮审查。主进程在 owner 的当前 revision 原子准备并提交 RFC 6902 补丁；拒绝、仅 test 或无实际变更不产生事务。renderer 合并事务推送与提示回执，去重并按 revision 重放。整轮更改为 pending review，台账或交付不能把它当已保存版本。

usePatchReview 以轮前后快照比较实体和关系，留存操作者步骤、业务摘要和覆盖层。新增与更新可定位到节点或边；删除可定位到仍存在的上下文。补丁卡与助理回复位于同一线程，待授权优先于保留/撤回快捷键。保留把本轮并入历史，撤回还原轮前快照；两者只在当前仍匹配审查快照时处理。之后可用正常撤销历史找回已保留的改动。

代表测试：导入表单保护取消、空文本和开窗重试；模型会话与 review 测试保护事务重放、前后快照、变更定位及保留/撤回；工作台测试覆盖权限卡优先级。

相关：[工作区](./workspace-surfaces.md) · [ACP Agent 与 Pi Harness](../agents/pi-harness.md) · [受控模型变更](../model/commands-and-session.md)
