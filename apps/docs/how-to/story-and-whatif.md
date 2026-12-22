---
title: 逐步审阅业务故事与推演 What-If 异常分支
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

# 逐步审阅业务故事与推演 What-If 异常分支

<script setup>
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

领域故事把静态模型变成可逐步核对的时间线。在桌面端工作台，你可以编写符合履约建模约束的故事、离线审阅主流程、观察跨合同 `plays_role` 角色协作，并在任意履约请求上发起 **What-If 异常假设推演**。

## 编写领域故事的实践规范

- 用 `primaryContextRef` 锚定单个合同或签约前上下文。故事从该段的首份跨角色凭证起步。用 `fixtures` 声明既有领域资源，可通过 `pathParameters` 引用资源 ID。
- `activity` 写简短动词，`workObjectRef` 引用具体凭证或本地 `role.evidence` 槽位。旁白以实际 `values` 和 `basedOn` 为依据，可复用步骤避免「首位」「首笔」等单次序数词。
- 用 `prerequisites` 引用已完成的前置工作，重复实例使用不同 `alias`，例如 `sub1#paid-1`。本合同异常从 `forkedFrom` 接续，跨合同补救独立建故事并引用上游违约凭证。
- 在旅程的 `prerequisiteBindings` 中为每个实例写一项。例如月度稿酬旅程用 `targetRef: "sub2"` 选中第二位读者，在 `instanceOverrides` 中用 `label` 标明称呼，`timeShift: "+P2D"` 将订阅和委托扣款平移两天。`steps` 以提供方的步骤 ID 为键，可为单步指定绝对 `asOf` 或自由输入 `values`。覆写后的时点须满足凭证依赖和分叉顺序，验收编译会重新计算 CEL 派生字段。
- 中途委托在调用方写本地 `role.evidence` 槽位步，支撑故事用 `inputs` 声明收到的凭证。在 `journeys/*.json` 设置 `rootStoryId`，在 `roleBindings` 为槽位绑定 `providerStoryId`、`returnStepId` 和 `inputBindings`。返回凭证通过 `plays_role` 扮演槽位。切换渠道时，在 `prerequisiteBindings` 里指定 `targetRef` 和 `providerStoryId`。
- HTTP 拒收由验收层自动派生。CEL 资格、数值门槛等反例在相应规则的 `counterexamples` 中声明。

## 审阅故事与旅程

从[案例索引](../guide/examples)下载工作区，或在 Evidence 根目录运行 `pnpm examples:fetch`，按下文路径打开案例。

1. 打开工作区（如 `examples/column-subscription`），按 `Cmd/Ctrl+3` 打开「业务流」面板。画布顶部的业务流菜单用「旅程」标明装配后的流程。
2. 在左侧导航选择旅程。中央剧本按幕列出步骤，别名区分重复实例。审阅单条业务故事时，可展开「此前已完成的步骤」查看前置凭证。
3. 点击剧本中的步骤，原地展开旁白、单据和系统自动核定或带出的字段。可以用伴随图上的「上一步」「下一步」移动，通过面包屑返回跨合同委托的来源。拖动画布后可点击「重新跟随」。

::: info 离线终端查看故事
在命令行使用 `pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement` 可输出完整 Markdown（或通过 `--format json|text` 导出）；增加 `--export` 可刷新 `.evidence/stories/story.*`。
:::

## 在履约请求上发起 What-If 推演

打开 `examples/freight-dispatch`，在主流程 `on-time-settlement` 中选择第 8 步 **「卸货送达申请」**。

在这一步底部展开 **「如果这一步出现违约或超时？」**。可选假设来自当前模型中的履约条件。

| 异常假设       | 核实的模型条件                                   |
| -------------- | ------------------------------------------------ |
| **到期未交**   | 超过约定截止时刻仍未收到满足请求所需的确认凭证。 |
| **超时确认**   | 确认动作发生在约定的时间窗口之后。               |
| **量额不足**   | 实际交付数量或实付金额未达到履约条件要求。       |
| **结果不达标** | 确认记录的成果指标未满足完成条件。               |
| **缺少佐证**   | 确认依赖的外部证明材料缺失或尚未关联。           |

1. **查看被冻结的下游步骤**：点击「超时确认」后，画布与步骤列表会立即标出受违约影响而**已冻结**的后续步骤（如原路径上的正常签收与全额开票）。
2. **查看已建模的异常分支**：在「已约定的异常处置」中点击 **「查看分支」**，可以直接切入分叉故事 `late-settlement`——对比提前 8 小时送达（运费 `85,000` 分、扣款 `0` 分）与逾期 26 小时送达（按两个已开始的 24 小时区间共扣 `5,000` 分，开票 `80,000` 分）。
3. **和 AI 一起续写新的补救分支**：选中某个假设后点击 **「和 AI 一起续写异常分支」**（或针对模型尚未覆盖的突发取消场景直接在请求上对话），说明「由谁接手、签发什么补偿凭证、哪些下游步骤终止」。助手会自动收到锚定的分支起点 `forkedFrom`、触发条件与受影响范围；分支当轮生效，审阅分叉步骤与旁白后可从 Checkpoint 撤回。
4. **恢复正常流**：再次点击同一假设卡片或点击 **「恢复正常流」** 即可清除异常结果与高亮。

### What-If 异常探问的三条建模红线

- **重试、终止或转人工 ≠ 违约赔付**：只有确有另一项新的补偿义务或对价履行时，才用 `grow_fulfillment` 建补偿分支；未明确确认凭证时只建请求。尚未商定的“重试或停止续费”只作为待确认处置记录，不强行算作赔付。
- **区分「到期未交」与「超时后才确认」**：`missing_confirmation`（`on_deadline`）只能判定超过截止时仍未收到确认，无法核算依赖实际交付数量/时间的罚金；`late_confirmation`（`on_emit`）在收到迟到确认后才能据实结算扣款。
- **缺少工作日历或依赖条款时不捏造 CEL**：例如「三个工作日内开票」，在未建模工作日历与起算时刻前保留原始条件并向业务方确认，不硬换算成自然日或 `72h`。

### 衔接交付中心：按故事流逐幕审阅 API

按 `Alt+D` 打开交付中心后，可以从「故事与接口」切入 **「审核业务流」**，沿每条故事逐幕检查绑定的 OpenAPI 端点、请求入参剥离与 `403` / `409` / `422` / `502` / `503` 断言样例。

在「查阅故事」中选中一个 GET，可以直接调整允许查阅的角色。至少保留一名读者。移除角色会生成 403 验收用例，故事随即转为手写，后续自动同步会保留修改。点「查看 Bruno 验收步骤」核对前置流。缺口雷达只列出活跃实体尚未覆盖的操作，可点「AI 生成故事」补齐。

## 推演付款超时与货运晚到

<DemoFilm scene="story-whatif" title="到账确认晚于截止时间会怎样？">
  在第三方代付旅程中，账单发出 24 小时后到期。迟到确认使第 3、8、9、10 步中断，读者无法继续申请开通。恢复正常流后，再核对原到账确认。这是离线推演，预付账户清单中的 409 用例另行验证。
</DemoFilm>

<span id="演示-·-从卸货申请推演逾期分支"></span>

<DemoFilm scene="freight" title="晚到 26 小时，运费如何从 850 元变成 800 元？">
  货主签收后，结算方根据送达回执按两个计费日各扣 25 元。实付与发票都为 800 元。分服务验收只连接本地结算服务，运单与撮合由替身提供，未覆盖货主拒收。
</DemoFilm>
