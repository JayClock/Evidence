---
title: 十五分钟建立第一个模型
description: 从自然语言业务描述出发，通过桌面端 AI 起草故事、审阅补丁、锁定 CEL 派生规则、导出 OpenAPI 3.1 并执行 HTTP 验收。
docType: guide
nxProjects:
  - cli
  - desktop
nxTargets:
  - cli:build
covers:
  - apps/cli/src/commands/check.ts
  - apps/cli/src/commands/export.ts
---

# 十五分钟建立第一个模型

<script setup>
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

本教程带你从一段自然语言业务描述出发，通过桌面端 AI 起草履约模型、在画布上逐轮审阅并锁定 CEL 派生规则、导出 OpenAPI 与验收套件，并最终对后端执行 HTTP 黑盒验收。

## 准备条件

- 已启动桌面端工作台，且按 `Cmd/Ctrl+,` 配置好了内置 Pi、本地 Ollama 或外部 ACP CLI 助手（详见 [配置 AI 助手与 MCP](../how-to/ai-and-mcp)）。
- 确保默认项目目录可写；如果要自选保存位置，可准备一个可写的空目录。
- 若要运行最终的 HTTP 验收步骤，需另备一个按导出契约实现的测试服务。

## 第一步：导入原文并审阅首轮骨架

首页的「从业务模式开始」提供三种起点。

- **已有业务资料**。在起草区粘贴原文或拖入文档，展开「查看匹配依据与待确认问题」，核对命中短语和建议。匹配在本机运行，不会自动创建项目。没有合适的候选也能继续。回访时可按 `Cmd/Ctrl+I` 展开起草区。
- **想参考一条业务主线**。打开全部范式，选择「填入主线」后修改原文。也可以多选[履约模式](../concepts/business-patterns)，例如询价报价、周期计费、条件退款，点「按所选模式起草」。起草区已有内容时，确认替换才会改写原文。点「查看案例」会在系统浏览器打开对应的 GitHub 案例。
- **直接使用完整模型**。点「使用模板」，核对所选模板和保存位置后创建项目。模型里的金额、时限和权责是案例约定，请按实际业务修改。模板、服务蓝图和空白模型都能离线使用，无需配置 AI。

本教程从业务资料起草。在起草区粘贴以下业务约定。

> 采购方向供货方订购 3 件商品，每件 15 元，总价由系统核算。付款后采购方提交交付申请，供货方应在申请发起后 72 小时内交齐并提供发货单。开票要有付款和交付回执。

点击「开始 AI 起草」打开本机草稿。在全景剧本中审阅签约、付款、交货和收货的顺序，核对模拟金额与单据。需要修订时在步骤或字段上批注，再一次提交。审阅后用「保存到本地项目…」选择目录。

## 第二步：带着画布选区审阅并锁定派生规则

1. **空间指针追问**：在自动布局后的画布中点击「交货申请」，按 `/` 打开对话（会自动携带当前选区），追问「72 小时从哪一步起算，哪份凭证可以证明按时交齐？」，核对 `responsibleRoleRef` 与引用关系。
2. **核对订单总价的来源**。按 `Cmd/Ctrl+1` 打开「业务概念词典」，搜索 `total_amount_minor`，按回车打开商品订单合同的「订单总价」。开启「工程信息」查看计算规则。
   - 数量（`quantity`）和单价（`unit_price_minor`）是合同条款。两条签约路径都由调用方提交货号、数量和单价。经报价签约时，提交的条款应与报价一致。
   - 总价必须绑定为 **CEL 派生规则（`quantity * unit_price_minor`）**，并移除与之冲突的输入来源，确保调用方无法在签约接口传入伪造总价。[详细原理见锁定 CEL 派生与能力输出](../how-to/cel-derivation)
3. **检查本轮 Checkpoint**。写入完成后自动生效，可在摘要条查看故事变化或恢复历史版本。
4. **核对故事与交付**：在流程导航中选中业务故事，确认订单总价显示为 `4,500` 分。按 `Cmd/Ctrl+E` 打开交付中心，先检查阻断项，再按故事核对 OpenAPI 端点与样例。

## 第三步：导出契约并分派实现任务

安装 CLI 后，将 `MODEL_DIR` 设为刚保存的工作区目录。

```sh
MODEL_DIR="/path/to/商品订单"
evidence check --workspace "$MODEL_DIR"
evidence export --workspace "$MODEL_DIR"
evidence export --workspace "$MODEL_DIR" --verify
```

如需对照完整模型，可打开[案例索引](./examples)中的商品采购工作区，并将 `MODEL_DIR` 指向它的根目录。

将生成的入口与切片索引（而非冗长的自然语言 Spec）交给前后端开发者或编码助手：

- 从 `.evidence/INDEX.md` 进入 `tasks.md` 领取三类任务，按链接查阅能力卡和 `interactions.md`。发布清单提供单卡的稳定入口。
- `.evidence/delivery/release/openapi.json` 是用于代码生成的自包含 OpenAPI 3.1 契约。保留 Scalar 资源并打开 `.evidence/delivery/docs/index.html` 即可离线查阅。
- `.evidence/acceptance/evidence-acceptance.json` 是 `evidence test` 使用的完整 `AcceptancePlan`。用 Bruno 生成的 README 查找已映射检查，用 `.evidence/delivery/implementation/triage.json` 排查失败。

你可以给编码助手下达明确提示：

> 「请从 `.evidence/INDEX.md` 打开 `tasks.md`，按指定实例读取能力卡。服务端按规则核算 `total_amount_minor` 并验证覆盖拒收。客户端按场景提交允许的字段。用 `evidence test` 验证服务。在产品仓库按角色和 HAL 动作编写前端测试。」

更多上下文划分技巧详见 [用 Evidence 驱动 AI Coding](../how-to/ai-coding-workflow)。

## 第四步：对运行的测试服务执行黑盒验收

启动你的后端服务并保证测试账本为空，在严格归属模式下配置本地测试主体凭证（`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 或 `--auth-profiles`），将 `TEST_URL` 替换为服务地址后执行：

```sh
TEST_URL=http://127.0.0.1:8080
evidence test --workspace "$MODEL_DIR" --target "$TEST_URL" --verbose
```

若测试出现红灯，先对照 `.evidence/delivery/implementation/triage.json` 与第一条失败步骤的状态码排查（例如尝试手填总价时是否返回预期的 `422 input.forbiddenField`，或 `Location` / HAL `_links` 是否可继续追踪后续步骤）；也可以在桌面端按 `Shift+D` 切入工程视角，直接对运行中的测试服务做单步链式联调。[了解三道关卡各自的职责](../concepts/three-gates)

<span id="演示-·-从原文起草并审阅三份凭证"></span>

## 直签与报价签约怎样核对？

<DemoFilm scene="draft-review" title="从采购原文起草并拍板">
  这份直签草稿的总价是 3 × 1,500 = 4,500 分。核对交付申请的时间和 72 小时后的截止时间，再确认 AI 提出的待定事项。
</DemoFilm>

切换到参考示例 `commodity-rfp` 的 `order-from-quotation` 时，经报价签约的另一笔订单为 12 × 1,250 = 15,000 分。两条路径都由服务端核定总价。
