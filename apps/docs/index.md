---
layout: home
hero:
  name: Evidence Framework
  text: 从履约事实到后端验收
  tagline: The Pencil for Backend Architecture · 用领域故事与履约建模法在确定性画布上共创业务模型，再用同一个模型投影 OpenAPI 3.1 与 HTTP 黑盒验收套件。
  image:
    src: /logo.svg
    alt: Evidence Framework
  actions:
    - theme: brand
      text: 五分钟快速体验
      link: /guide/quickstart
    - theme: alt
      text: 安装与环境准备
      link: /guide/installation
    - theme: alt
      text: 建立第一个模型
      link: /guide/first-model
features:
  - title: 领域故事起手与履约建模融合
    details: 模糊场景先用领域故事确认原文事实与分叉，支持条款三分类与服务蓝图解析，再渐进收敛为合同、履约对与跨合同 plays_role。
    link: /concepts/domain-storytelling-and-fm
  - title: 确定性画布与逐轮审阅门禁
    details: 内置 Pi（含 Ollama 等本地无 Key 端点）、本地 ACP CLI 或外部 MCP 助手通过受控算子提交原子补丁，支持一键保留或撤回整轮修改。
    link: /concepts/philosophy
  - title: CEL 派生与能力契约隔离
    details: 金额、期限与状态由服务端 CEL 规则或领域/第三方角色能力输出求值；导出 OpenAPI 时自动剥离入参并用 HTTP 422 负向用例验证。
    link: /how-to/cel-derivation
  - title: 故事回放与 What-If 异常推演
    details: 离线重放带业务时钟和旁白的领域故事；在任意履约请求上推演 5 类本地异常假设，观察被冻结步骤并与 AI 续写补救分支。
    link: /how-to/story-and-whatif
  - title: OpenAPI 3.1 与双门禁 HTTP 验收
    details: 投影聚合、上下文与部署单元契约，运行 Regression / DoD 黑盒验收，并使用固定版本 oasdiff 检查跨版本兼容性。
    link: /how-to/ci-gates
  - title: 可选 OTLP / Langfuse 轨迹观测
    details: 默认关闭遥测；可按轮次追踪工具调用和 token 用量，将审阅撤回与手动覆盖反馈回流至 Promptfoo 评测套件。
    link: /how-to/observability
---

<script setup>
import { withBase } from 'vitepress'
</script>

## 端到端建模与验收闭环

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/workflow-zh.svg')" alt="Evidence Framework 端到端工作流" />
  <div class="ev-diagram-caption">模型先于任何具体语言和框架存在；人类在画布把关权责与派生边界，后端实现由独立的 HTTP 验收套件检验。</div>
</div>

## 桌面工作台与终端闭环一览

<div class="ev-media-frame">
  <img :src="withBase('/media/draft-review.jpg')" alt="Evidence 桌面工作台：从原文起草凭证并逐轮审阅" />
</div>

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
