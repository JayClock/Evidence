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
import { withBase } from 'vitepress'
</script>

本教程带你从一段自然语言业务描述出发，通过桌面端 AI 起草履约模型、在画布上逐轮审阅并锁定 CEL 派生规则、导出 OpenAPI 与验收套件，并最终对后端执行 HTTP 黑盒验收。

## 准备条件

- 已启动桌面端工作台，且按 `Cmd/Ctrl+,` 配置好了内置 Pi、本地 Ollama 或外部 ACP CLI 助手（详见 [配置 AI 助手与 MCP](../how-to/ai-and-mcp)）。
- 确保默认项目目录可写；如果要自选保存位置，可准备一个可写的空目录。
- 若要运行最终的 HTTP 验收步骤，需另备一个按导出契约实现的测试服务。

## 第一步：导入原文、审阅起草故事并铺设骨架

在桌面首页有两种常见起点：

- **使用内置模板**：新建项目时可直接选择 `procurement`（商品采购）、`subscription`（专栏订阅）、`service_blueprint`（服务蓝图起点）或 `blank`（空白模型）；
- **从业务资料起草（本教程演示）**：在首页起草区粘贴以下业务约定。回访时可按 `Cmd/Ctrl+I` 展开起草区。首页会显示建议保存路径；只有要改存到其他目录时才点「更改位置」。

> 采购方直接向供应商订购 12 件商品，每件 1,250 分。服务端签约时核定总价。采购方凭渠道流水确认付款，供应商交货，采购方凭发货单确认收到的件数。少交时保留交货申请，待供应商补齐。

点击「创建并 AI 起草」后，工作台会自动打开画布对话并遵循 **Story-First 共创流程**：

1. **先确认领域故事**：AI 会先在对话中分步草拟一条业务故事，明确标出哪些是 **「原文事实」**、哪些是 **「待确认补全」**（本轮不会写入模型）。
2. **确认后铺设骨架**：核对无误后，回复确认故事并要求助手：
   - 建立采购方、供货方两个参与方角色，以及商品订单、付款与交货两对履约请求/确认；
   - 关联付款对应的支付凭证与交货对应的发货单；
   - 保存这条从签约、付款到分批/足额收货的领域故事（附带业务白话 `narration`）。

::: tip 先故事、再骨架、后收紧细节
如果需求还有未定分支，先在故事阶段对齐再落图；而当模型已有明确骨架时，诸如修改字段名或补充校验规则等确定指令会由 AI 直接调用对应算子修改，无需重复起草完整故事（详见 [从原文、蓝图与对话渐进建模](../how-to/ingestion-and-progressive-modeling)）。
:::

## 第二步：带着画布选区审阅并锁定派生规则

1. **空间指针追问**：在自动布局后的画布中点击「交货申请」，按 `/` 打开对话（会自动携带当前选区），追问「谁负责补齐少交的商品，哪份凭证用来核对实收件数？」，核对 `responsibleRoleRef` 与引用关系。
2. **检查总台账与服务端派生**：先保留或撤回当前待审补丁，然后按 `Cmd/Ctrl+1` 打开「总台账」。找到订单的 `total_amount_minor`（总价）字段：
   - 数量（`quantity`）和单价（`unit_price_minor`）属于**外部请求输入（`request-input`）**；
   - 总价必须绑定为 **CEL 派生规则（`quantity * unit_price_minor`）**，并移除与之冲突的输入来源，确保调用方无法在签约接口传入伪造总价。[详细原理见锁定 CEL 派生与能力输出](../how-to/cel-derivation)
3. **逐轮保留或撤回**：每轮模型工具写完后，画布底部会出现审阅条。检查节点变更与体检报告后：
   - 满意则按 `Cmd/Ctrl+Enter` **保留修改**（合并入撤回栈并自动落盘）；
   - 偏离预期则按 `Cmd/Ctrl+Backspace` **整轮撤回**，重新澄清后再试。
4. **体检、播放故事与按流审阅**：按 `Cmd/Ctrl+2` 打开体检查看非阻塞线索；按 `Cmd/Ctrl+3` 打开业务流并播放，验证订单总价显示为 `15,000` 分；再按 `Alt+D` 打开交付中心，按「业务流」逐幕核对投影出的 OpenAPI 端点与样例。

## 第三步：导出契约并交给后端实现

在框架仓库根目录将 `MODEL_DIR` 指向你的业务工作区目录，依次检查并导出交付物：

```sh
MODEL_DIR="/path/to/商品订单"
pnpm evidence check --workspace "$MODEL_DIR"
pnpm evidence export --workspace "$MODEL_DIR"
pnpm evidence export --workspace "$MODEL_DIR" --verify
```

（若想先对照完整参考模型，可将 `MODEL_DIR` 设为 `examples/commodity-rfp`。）

将生成的入口与切片索引（而非冗长的自然语言 Spec）交给前后端开发者或编码助手：

- `.evidence/INDEX.md` 与 `AGENTS.md` 受管区块：指导编码助手按需读取单个端点切片卡（`.evidence/acceptance/index/slices/<sliceKey>.json`），避免一次性塞入全部文档；
- `.evidence/delivery/release/openapi.json`：零私有扩展的 HAL-only OpenAPI 3.1 接口规格（约定外部资源边界与只读派生字段，可直接对接 `openapi-typescript` / `orval` / Prism 等工具衍生前后端类型定义与 Mock 数据）；
- `.evidence/acceptance/`：含独立切片 Bruno 用例、故障速查表 `index/triage.json` 与黑盒 HTTP 验收清单（通过 `evidence test` 驱动后端迭代修复）。

你可以给编码助手下达明确提示：

> 「请从 `.evidence/INDEX.md` 开始，按 `.evidence/acceptance/index/manifest.json` 逐张实现并验证切片；技术栈与内部结构由你选择，服务端按规则核算 `total_amount_minor` 并拒绝客户端覆盖。每完成一张切片跑通其 Bruno 用例，最后用 `evidence test` 跑通全量契约。」

更多上下文划分技巧详见 [用 Evidence 驱动 AI Coding](../how-to/ai-coding-workflow)。

## 第四步：对运行的测试服务执行黑盒验收

启动你的后端服务并保证测试账本为空，在严格归属模式下配置本地测试主体凭证（`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 或 `--auth-profiles`），将 `TEST_URL` 替换为服务地址后执行：

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace "$MODEL_DIR" --target "$TEST_URL" --verbose
```

若测试出现红灯，先对照 `.evidence/acceptance/index/triage.json` 与第一条失败步骤的状态码排查（例如尝试手填总价时是否返回预期的 `422 input.forbiddenField`，或 `Location` / HAL `_links` 是否可继续追踪后续步骤）；也可以在桌面端按 `Shift+D` 切入工程视角，直接对运行中的测试服务做单步链式联调。[了解三道关卡各自的职责](../concepts/three-gates)

## 演示 · 从原文起草并审阅三份凭证

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="从原文起草并审阅三份凭证" :poster="withBase('/media/draft-review.jpg')" :src="withBase('/media/draft-review.mp4')"></video>
</div>

> 录屏中先输入商品询价原文，再回答 Pi 的追问。点击「保留修改」后，在画布上查看商品询价书、报价单和商品订单。片中剪短了模型响应的等待时间。
