---
type: architecture
title: 受控模型变更、会话与历史
description: 类型化模型算子、主进程事务、RFC 6902、ModelSession 撤销历史与对话内待审状态。
tags: [mutations, session, undo, subscriptions, patches, diff, graph, purity]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-02T14:37:16.944Z
sources:
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-bab9cd022cd0c06c4edacf32
    resource: repo://libs/evidence-model-core/src/diff/modelDiff.ts
  - id: openwiki-source-c6f998270d30fac839dc0715
    resource: repo://libs/evidence-model-core/src/model/graph.ts
  - id: openwiki-source-5f7aa18271519108d52c8b0d
    resource: repo://libs/evidence-model-core/src/mutations/attributeMutations.ts
  - id: openwiki-source-6aa88597ad507455da0395d6
    resource: repo://libs/evidence-model-core/src/mutations/derivationMutations.ts
  - id: openwiki-source-f9bdd97bedce682d7ba772f7
    resource: repo://libs/evidence-model-core/src/mutations/entityMutations.ts
  - id: openwiki-source-719c33f78b7e011a9ae31e2b
    resource: repo://libs/evidence-model-core/src/mutations/errors.ts
  - id: openwiki-source-bbf79e218d6aafb73b87b3af
    resource: repo://libs/evidence-model-core/src/mutations/evidenceGrowth.ts
  - id: openwiki-source-018d7f07550f9f8d085a8f81
    resource: repo://libs/evidence-model-core/src/mutations/fulfillmentMutations.ts
  - id: openwiki-source-435cf97447e9a87f2921f3cd
    resource: repo://libs/evidence-model-core/src/mutations/guards.ts
  - id: openwiki-source-32b6905d2b3e0b5d4b3caa0f
    resource: repo://libs/evidence-model-core/src/mutations/relationshipMutations.ts
  - id: openwiki-source-ff9543d041ae3c5c225cf524
    resource: repo://libs/evidence-model-core/src/mutations/ruleMutations.ts
  - id: openwiki-source-4c4f0db3349252fd6e1ca091
    resource: repo://libs/evidence-model-core/src/operators/execute.ts
  - id: openwiki-source-59faec0d038d74b9000ceda9
    resource: repo://libs/evidence-model-core/src/operators/registry.ts
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
  - id: openwiki-source-5552b65f098f7942c5396da6
    resource: repo://libs/evidence-model-core/src/session/jsonPatches.ts
  - id: openwiki-source-c942e4aaedbc6e89cb7d819f
    resource: repo://libs/evidence-model-core/src/session/transactions.ts
  - id: openwiki-source-307bb5e668d266a4bd7c1f2d
    resource: repo://libs/evidence-schema/src/ast/jsonPatch.ts
  - id: openwiki-source-f3dd6cff8734842de5630223
    resource: repo://libs/evidence-tools/src/index.ts
generated: { by: "pi", at: "2026-12-02T14:37:16.944Z" }
---

# 受控模型变更、会话与历史

`createModelSession` 以类型化算子、Immer 草稿及正反补丁管理编辑；外部写入使用 RFC 6902 + RFC 6901 字符串指针。

## 会话所有权与提交

session持current document、惰性memo DomainGraph、selection、undo/redo、listener Set。公开读getDocument/getGraph/getSelection/validate/canUndo/canRedo；写 dispatch、applyCommittedTransaction、reloadDocument；历史undo/redo；选择select/selectAttribute/clearSelection与subscribe。

dispatch 只接 registry 的 dual 算子；执行器校验输入并在隔离 draft 内运行，失败或无改动不登记事务。事务含正反补丁、受影响与新建 ID；普通 commit 清 redo，通知文档与历史订阅。

历史默认保留 100 条；undo/redo 应用已存正反补丁，不重跑算子。待审轮保留后成为一条历史，撤回恢复轮前快照；待审时不能走普通历史。reloadDocument 替换文档并清历史。

## 渐进建模不是绕过语法

建模允许未补齐的草图，但注册算子实施业务守卫。提交有名的外部算子要求首条 test 比较整份基线，并严格解析提交结果；原始补丁仍受安全路径与文档语法约束，但不会调用所有领域算子。实体变更复用 schema 的放置守卫，包括渠道角色和履约元数据。

## Guarded domain mutators

mutations/下的函数接受draft并原地更新draft，不能拿普通共享源直接当可变容器。guards核实ID grammar/跨集合唯一、实体/context/root合同、party roles已绑定、分类/责任边界。ModelMutationError有稳定code/details，供工具诊断而非解析中文。

entity identity的id/type/category不可随update改，rule的id/type/kind/context/target保持；派生目标存在时attribute rename拒绝，不能可靠重写expression。entity删除先枚举所有引用，不cascade则entity.referenced，cascade仅删可安全移除引用；derived attribute移除先处理rule，不能留悬空target。relationship拒绝self与错误plays_role方向。

复合mutators同步写合同root、派生双向或完整履约结构，在一个recipe形成一次历史。证据可不先定责而独立生长，后续可拆分请求/确认、绑定结构化来源、为履约组指定上下文并记录补偿。

## Agent、MCP与差异对比

MCP 在主进程原子提交，renderer 用 applyCommittedTransaction 重放；主进程发布 revision 事务，待审轮由 renderer 聚合、保留或撤回。diffDomainModels 是实体、关系、规则与关键数据的只读比较，供覆盖层使用，不等同写操作。自动传感器从落盘流水线触发。

## 相关页面

- [渲染会话、布局与实时同步](../desktop/renderer-state.md)
- [静态门禁、CEL 与样例求值](./checks-and-simulation.md)
- [模型工作区与源文件](./source-formats.md)
