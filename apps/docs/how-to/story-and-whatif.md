---
title: 播放业务故事与推演 What-If 异常分支
description: 编写带业务时钟与旁白的领域故事、在画布核对跨合同 plays_role 协作，并对履约请求发起 What-If 异常假设推演。
docType: how-to
nxProjects:
  - evidence-model-core
  - evidence-fulfillment
nxTargets:
  - evidence-model-core:test
  - evidence-fulfillment:test
covers:
  - libs/evidence-model-core/src/trace/storyResolver.ts
  - libs/evidence-fulfillment/src/whatIf/whatIfTriggers.ts
---

# 播放业务故事与推演 What-If 异常分支

<script setup>
import { withBase } from 'vitepress'
</script>

领域故事把静态模型变成可逐帧核对的时间线。在桌面端工作台，你可以编写符合履约建模约束的故事、离线播放主流程、观察跨合同 `plays_role` 角色协作，并在任意履约请求上发起 **What-If 异常假设推演**。

## 编写领域故事的实践规范

在手写或让 AI 增删 `stories/*.json` 时，遵循四条与验收一致的纪律（完整原理见 [领域故事与履约建模法融合实践](../concepts/domain-storytelling-and-fm)）：

- 用 `fixtures` 声明故事开始前已存在的领域资源。步骤可通过 `pathParameters`（`stepRef` 和 `jsonpath`）读取种子中的资源 ID。
- **步内元素与 `narration`**：`activity` 只填简短纯动词，`workObjectRef` 只填具体凭证（不为 `plays_role` 拆分虚拟步骤）；每个新增或修订步骤都应附带 2–3 句基于本步 `values` 与 `basedOn` 的纯业务中文 `narration`，不出现 UUID 或字段名。
- 用 `primaryContextRef` 指定主合同，用 `prerequisites` 引用前置故事及可选的截断步骤。同一前置故事的多次实例用不同 `alias` 区分。业务违约要从 `forkedFrom` 触发点续写到处置闭环。
- HTTP 拒收由验收层自动派生。CEL 资格、数值门槛等反例在相应规则的 `counterexamples` 中声明。

## 播放故事与核对跨合同 `plays_role`

1. 打开任意工作区（如 `examples/freight-dispatch` 或 `examples/video-vip-membership`），按 `Cmd/Ctrl+3` 打开左侧 **「业务流」** 面板。
2. 选择一条故事后，点击 **「播放模拟」**（支持调整倍速）或直接点击步骤序号定位。 列表按合同分组，回放默认只显示本故事自有步骤，之前达成的凭证可在「前置已达成事实」展开查看。
3. **观察旁白与计算依据**：
   - 右侧「剧情演进」会优先显示步骤中记录的 `narration` 旁白（缺省时由本地事实自动生成），并展开「系统自动核定 / 带出」逐项对照计算规则或来源凭证。
   - 若模型包含 `plays_role`（如 `examples/video-vip-membership`），步内标题自动展示 `个人会员（订阅用户） → 会员服务商（视频服务商）` 等参与方归属；凭证据扮演跨合同插槽时，单据头直接标注 `自动代扣确认（扮演：充值确认）`，画布仅高亮对应因果期次的 `party_link` 与 `roleify_link`，不额外拆出虚拟步骤。
4. **镜头接管**：播放期间拖动画布可自由观察细节，点击顶部横幅的 **「重新跟随」** 恢复追踪；点击步骤计数器可回到全览视图。

::: info 离线终端查看故事
在命令行使用 `pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement` 可输出完整 Markdown（或通过 `--format json|text` 导出）；增加 `--export` 可刷新 `.evidence/stories/story.*`。
:::

## 在履约请求上发起 What-If 推演

打开 `examples/freight-dispatch`，播放主流程 `on-time-settlement` 到第 8 步 **「卸货送达申请」**。

在右侧 **「如果这一步没按约定发生？」** 面板中，系统只会展示**当前模型中有规则依据**的异常假设：

| 异常假设       | 核实的模型条件                                   |
| -------------- | ------------------------------------------------ |
| **到期未交**   | 超过约定截止时刻仍未收到满足请求所需的确认凭证。 |
| **超时确认**   | 确认动作发生在约定的时间窗口之后。               |
| **量额不足**   | 实际交付数量或实付金额未达到履约条件要求。       |
| **结果不达标** | 确认记录的成果指标未满足完成条件。               |
| **缺少佐证**   | 确认依赖的外部证明材料缺失或尚未关联。           |

1. **查看被冻结的下游步骤**：点击「超时确认」后，画布与步骤列表会立即标出受违约影响而**已冻结**的后续步骤（如原路径上的正常签收与全额开票）。
2. **回放已建模的异常分支**：在「已约定的异常处置」中点击 **「放映」**，可以直接切入分叉故事 `late-settlement`——对比提前 8 小时送达（运费 `85,000` 分、扣款 `0` 分）与逾期 26 小时送达（按两个已开始的 24 小时区间共扣 `5,000` 分，开票 `80,000` 分）。
3. **和 AI 一起续写新的补救分支**：选中某个假设后点击 **「和 AI 一起续写异常分支」**（或针对模型尚未覆盖的突发取消场景直接在请求上对话），说明「由谁接手、签发什么补偿凭证、哪些下游步骤终止」。助手会自动收到锚定的分支起点 `forkedFrom`、触发条件与受影响范围；审阅分叉步骤和旁白后按 `Cmd/Ctrl+Enter` 保留或 `Cmd/Ctrl+Backspace` 撤回。
4. **恢复正常流**：再次点击同一假设卡片或点击 **「恢复正常流」** 即可退出推演模式。

### What-If 异常探问的三条建模红线

- **重试、终止或转人工 ≠ 违约赔付**：只有确有另一项新的补偿义务或对价履行时，才用 `record_breach_outcome` 建补偿分支；未明确确认凭证时只建请求。尚未商定的“重试或停止续费”只作为待确认处置记录，不强行算作赔付。
- **区分「到期未交」与「超时后才确认」**：`missing_confirmation`（`on_deadline`）只能判定超过截止时仍未收到确认，无法核算依赖实际交付数量/时间的罚金；`late_confirmation`（`on_emit`）在收到迟到确认后才能据实结算扣款。
- **缺少工作日历或依赖条款时不捏造 CEL**：例如「三个工作日内开票」，在未建模工作日历与起算时刻前保留原始条件并向业务方确认，不硬换算成自然日或 `72h`。

### 衔接交付中心：按故事流逐幕审阅 API

故事在桌面端不仅是回放工具，也是交付审阅的骨架：按 `Alt+D` 打开交付中心后，可以从「API 候选清单」切入 **「审核业务流」**，沿每条故事逐幕检查绑定的 OpenAPI 端点、请求入参剥离与 `403` / `409` / `422` / `502` / `503` 断言样例。

## 演示 · 从卸货申请推演逾期分支

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="从卸货申请推演逾期分支" :poster="withBase('/media/story-whatif.jpg')" :src="withBase('/media/story-whatif.mp4')"></video>
</div>

> 录屏中在第 8 步选择「超时后才将货物送达指定卸货地」，查看中断的后续步骤，再请 AI 起草晚到补验申请和补验回执，查看待审修改。片中剪短了模型响应的等待时间。
