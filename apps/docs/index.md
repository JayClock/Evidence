---
layout: home
hero:
  name: Evidence
  text: 从业务约定到黑盒验收
  tagline: The Pencil for Backend Architecture · 不代写业务代码，用底层 Schema 核心协议与 React Flow 导览对齐需求共识，再投影 OpenAPI 3.1 与端到端 HTTP 黑盒验收。
  image:
    src: /logo.svg
    alt: Evidence
  actions:
    - theme: brand
      text: 五分钟快速体验
      link: /guide/quickstart
    - theme: alt
      text: 为什么是后端的 Pencil
      link: /concepts/ai-coding-paradigm
    - theme: alt
      text: 驱动 AI Coding 实战
      link: /how-to/ai-coding-workflow
    - theme: alt
      text: 安装与环境准备
      link: /guide/installation
features:
  - title: 聚焦核心约定，对齐跨角色共识
    details: 告别看板、表单与建表各说各话：从「约定 → 凭证 → 引用与核算」出发，用领域故事与履约建模法沉淀无歧义的数据与引用模型，不代写业务代码。
    link: /concepts/domain-storytelling-and-fm
  - title: React Flow 导览与 AI 审阅门禁
    details: 底层 FM v11 Schema 协议保证机器无歧义；上层通过确定性 React Flow 画布呈现实况导览，结合对话式 AI 建模并支持一键保留或撤回整轮修改。
    link: /concepts/philosophy
  - title: CEL 派生与能力契约隔离
    details: 金额、期限与跨期引用核算由服务端 CEL 规则或领域/第三方能力输出求值；导出 OpenAPI 时自动剥离入参并用 HTTP 422 负向用例验证。
    link: /how-to/cel-derivation
  - title: 故事回放与 What-If 异常推演
    details: 离线重放带业务时钟和旁白的领域故事；在任意履约请求上推演 5 类本地异常假设，观察被冻结步骤并与 AI 续写补救分支。
    link: /how-to/story-and-whatif
  - title: OpenAPI 3.1 与切片化黑盒验收
    details: 导出零私有扩展的 HAL-only OpenAPI 3.1（可供前后端生成类型与 Mock）、.evidence/INDEX.md 切片索引及 HTTP 端到端验收套件，配合 oasdiff 与工程视角原位联调实现代码。
    link: /how-to/ai-coding-workflow
  - title: 可选 OTLP / Langfuse 轨迹观测
    details: 默认关闭遥测；可按轮次追踪工具调用和 token 用量，将审阅撤回与手动覆盖反馈回流至 Promptfoo 评测套件。
    link: /how-to/observability
---

<script setup>
import { withBase } from 'vitepress'
</script>

## 端到端建模与验证闭环

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/workflow-zh.svg')" alt="Evidence 端到端工作流" />
  <div class="ev-diagram-caption">正如 Pencil 用 UI DSL + 截图比对迭代修复前端代码，Evidence 用 Schema 核心协议 + React Flow 对话共创 + OpenAPI 3.1 + 端到端 HTTP 黑盒流水线迭代校验任意语言栈实现。</div>
</div>

## 桌面工作台与终端闭环一览

<div class="ev-media-frame">
  <img :src="withBase('/media/draft-review.jpg')" alt="Evidence 桌面工作台：从原文起草凭证并逐轮审阅" />
</div>

::: tip 安装方式：npm CLI、桌面安装包或源码预览
可通过 `npm install -g @jayclock/evidence-cli`（或 `npx @jayclock/evidence-cli`）直接运行独立 CLI，前往 [GitHub Releases](https://github.com/JayClock/Evidence/releases) 下载桌面安装包，或克隆本仓库运行下文源码命令（详见 [安装与环境准备](/guide/installation)）。
:::

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
