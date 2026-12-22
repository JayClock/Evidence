---
layout: home
hero:
  name: Evidence
  text: 从业务约定到黑盒验收
  tagline: 在画布上核对谁出账、谁付款、凭什么开通，再用同一份模型生成 OpenAPI 3.1 接口和 HTTP 验收用例。
  image:
    src: /logo.svg
    alt: Evidence
  actions:
    - theme: alt
      text: 跟踪一笔 39 元订阅
      link: '#overview'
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
    details: 底层 FM Schema 协议保证机器无歧义；上层通过确定性 React Flow 画布呈现实况导览，结合对话式 AI 建模并支持在写入后查看变化或撤回整轮修改。
    link: /concepts/philosophy
  - title: CEL 派生与能力契约隔离
    details: 金额、期限与跨期引用核算由服务端 CEL 规则或领域/第三方能力输出求值；导出 OpenAPI 时自动剥离入参并用 HTTP 422 负向用例验证。
    link: /how-to/cel-derivation
  - title: 故事回放与 What-If 异常推演
    details: 离线重放带业务时钟和旁白的领域故事；在任意履约请求上推演 5 类本地异常假设，观察被冻结步骤并与 AI 续写补救分支。
    link: /how-to/story-and-whatif
  - title: OpenAPI 3.1 与切片化黑盒验收
    details: 导出 HAL OpenAPI 3.1、离线 Scalar、能力卡和实现任务。用 oasdiff 查兼容性，用 HTTP 验收测试部署上的服务。
    link: /how-to/ai-coding-workflow
  - title: 可选 OTLP / Langfuse 轨迹观测
    details: 默认关闭遥测；可按轮次追踪工具调用和 token 用量，将审阅撤回与手动覆盖反馈回流至 Promptfoo 评测套件。
    link: /how-to/observability
---

<script setup>
import { withBase } from 'vitepress'
import DemoFilm from './.vitepress/theme/DemoFilm.vue'
</script>

<span id="桌面工作台与终端闭环一览"></span>

<DemoFilm scene="overview" title="读者已扣款 39 元，为什么还不能阅读？">
  内容平台先出账。读者委托支付机构划款，订阅方凭本笔账单的实付凭证登记到账。平台核对金额与 24 小时期限后，才能按开通申请发放阅读权限。
</DemoFilm>

[查看订阅、版税与退款演示](/guide/examples#subscription) · [用 AI 起草第一份模型](/guide/first-model#draft-review)

## 端到端建模与验证闭环

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/workflow-zh.svg')" alt="Evidence 端到端工作流" />
  <div class="ev-diagram-caption">正如 Pencil 用 UI DSL + 截图比对迭代修复前端代码，Evidence 用 Schema 核心协议 + React Flow 对话共创 + OpenAPI 3.1 + 端到端 HTTP 黑盒流水线迭代校验任意语言栈实现。</div>
</div>

::: tip 安装方式：npm CLI、桌面安装包或源码预览
可通过 `npm install -g @jayclock/evidence-cli`（或 `npx @jayclock/evidence-cli`）直接运行独立 CLI，前往 [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases) 下载桌面安装包，或克隆本仓库运行下文源码命令（详见 [安装与环境准备](/guide/installation)）。
:::

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
