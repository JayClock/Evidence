---
title: 从业务材料起草故事与旅程
description: 从口述、合同与服务蓝图直接起草全景剧本，批量批注并通过 Checkpoint 回退。
docType: how-to
nxProjects:
  - evidence-agent
  - desktop
nxTargets:
  - evidence-agent:test
  - desktop:test
covers:
  - libs/evidence-agent/src/prompts/workflow.ts
  - apps/desktop/src/renderer/components/dashboard/DashboardAiComposer.tsx
---

# 从业务材料起草故事与旅程

在 Evidence Modeling 首页粘贴一段业务口述、合同条款或服务蓝图，也可拖入 Markdown、TXT、DOCX 文件。点击「开始 AI 起草」，工作台会打开本机临时草稿并直接开始建模。未配置助手时，可用「打开草稿」带入原文，配置后再发送。

## 在全景剧本里审阅首轮模型

有业务描述即可从主线起步。助手用合同上下文、角色和业务凭证串成可读的 Story，并在多个阶段或不同参与方需要交接时组合为 Journey。步骤里的日期、金额等模拟数据供具体核对，旁白把经办人、凭证和前后关系连起来。明确要求「先讨论，不改图」即可只读交流。

「全景剧本」按业务顺序展示步骤，Journey 还会展示分幕。滚动时画布高亮当前单据。用「单步详情」或「单步播放」查看一张单据及其上下游。底部的「下一步情景」可继续起草逾期、分期或拒收等分支。「如果这里出异常？」进入已有事实和规则的 What-If 推演。

## 批量修订、查看变化和回退

- 在步骤里点「添加修改意见」，或点单据字段添加带字段位置的批注。也可以直接发起一条字段修订。
- 收集好意见后，点「一次性提交给 AI 修订」。助手一次读取整批批注，并协调相关凭证、规则、样本和旁白。
- AI 写入当轮生效。用「查看故事变化」核对新增或删除的步骤、字段旧值和新值。用「撤回本轮」回到本轮之前，或从「历史 Checkpoint」恢复任意已列出的版本。恢复操作本身也可以用 `Cmd/Ctrl+Z` 撤销。

审阅后点击编辑器顶栏的「保存到本地项目…」，选择工作区目录或代码仓库。已存在的 Evidence 工作区需要另选目录。建模规范、CEL、API 契约及 422/409 等负向用例可在工程视角（`Shift+D`）和交付中心继续核对。

可独立试用三份起草材料。[起草练习场](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground)
