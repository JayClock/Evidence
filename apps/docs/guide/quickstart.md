---
title: 五分钟快速体验商品询价
description: 基于 examples/commodity-rfp 跑通模型检查、离线故事推演、交付物逐字节校验以及内置参考后端的 HTTP 黑盒验收。
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - tools/examples/fetch.mjs
---

# 五分钟快速体验商品询价

本教程用已完成的示例 `examples/commodity-rfp` 回答一个具体问题：**供应商给 12 件商品报了每件 1,250 分，谁来核定订单总价，下游又凭什么确认收款、交货与开票？**

安装依赖并获取示例后，模型检查与故事推演可以离线运行，无需配置 AI 密钥或外部数据库。文末的 HTTP 黑盒验收使用示例自带的本地参考服务。

## 第一步：构建 CLI 并探查模型

根据[安装与环境准备](./installation)克隆 Evidence 并安装依赖。下文所有 `pnpm` 命令均在 Evidence 根目录执行。第一条命令会按 `examples.lock.json` 指定的版本获取[商品询价示例仓库](https://github.com/evidence-modeling/example-commodity-rfp)。

::: tip 运行方式选择
只看模型时，可以单独克隆示例，或选择 **Code → Download ZIP** 下载并解压。在[桌面端](https://github.com/evidence-modeling/Evidence/releases)打开包含 `.evidence/` 的目录，或用 [npm CLI](./installation) 的 `--workspace` 指向该目录。下文的参考服务脚本需要 Evidence 源码环境。
:::

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp
```

你将看到类似输出：

```text
商品询价与订单签约 (commodity-rfp) — 27 entities, 21 relationships, 11 rules
```

## 第二步：依次运行三类核心检查

```sh
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

### 每一条命令在检查什么？

1. **`evidence check --scope ...`（静态检查）**
   输出：

   ```text
   Model: commodity-rfp
   PASSED: static model checks (not HTTP acceptance)
   ```

   它在内存中解析实体、关系、CEL 绑定和指定上下文（`c4ba2d7b-cf05-58b9-95e4-d24365c36c34`，即商品销售订单合同）内的责任归属。加上 `--json` 可查看规则列表与诊断摘要。

2. **`evidence story --flow order-from-quotation`（离线故事推演）**
   按步骤时间线展开「经询价报价签约」的完整单据流：
   - **第 1 步**：询价方（采购企业）发出《商品询价书》，订购 `cotton-01` 共 12 件，有效期 72 小时。
   - **第 2 步**：报价方（供货企业）提交《商品报价单》，由定价角色核定单价 1,250 分，服务端自动核算整单报价 `15000` 分。
   - **第 3 步**：采购方签署《商品订单合同》，服务端按 `rule.order-total` 自动核定总价为 `15,000` 分（¥150.00）。客户端如尝试伪造 `total_amount_minor` 提交，会在 `evidence test` 阶段由自动派生的 `input.forbidden_field` 负向用例验证返回 HTTP `422`。
   - 随后依次展开货款支付申请与回执（引用 `payment_proof_id`）、交货申请与回执（引用 `dispatch_note_id`），以及税务开票。

   ::: tip 查看另一个签约入口
   运行 `pnpm evidence story --workspace examples/commodity-rfp --flow direct-order`，可以看到不经报价、直接签署 3 件 × 1,500 分订单的流程，共享同一套后续履约链路。
   :::

3. **`evidence export --verify`（交付物同步校验）**
   输出：
   ```text
   Deliverables synchronized (exact byte comparison; no files written).
   ```
   它在内存中重新投影 OpenAPI 3.1 契约、交互地图、故事与旅程报告、HTTP 黑盒验收套件和受管 GitHub 工作流，并与仓库已提交的文件逐字节比对。

## 第三步：查看生成的交付产物

打开 `examples/commodity-rfp/` 下的导出目录，体会模型与实现如何解耦：

| 文件                                              | 作用                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `.evidence/INDEX.md`                              | 供编码助手按需导航的工作区入口（配合 `AGENTS.md` 受管区块与 `.evidence/delivery/implementation/slices/*.json` 切片卡）。 |
| `.evidence/delivery/release/openapi.json`         | 面向后端实现方的自包含 OpenAPI 3.1 规格（派生字段如 `total_amount_minor` 不会出现在签约请求体中）。                      |
| `.evidence/acceptance/evidence-acceptance.json`   | 编译后的 `AcceptancePlan`，包含请求序列、前置步骤、状态码及金额断言。                                                    |
| `.evidence/delivery/docs/index.html`              | 用 Scalar 离线查阅接口，保留同目录资源。                                                                                 |
| `.evidence/delivery/implementation/manifest.json` | 定位单张能力卡与共用协议、排查文件。                                                                                     |
| `.evidence/delivery/implementation/tasks.md`      | 领取前端对接、服务实现和验证任务，进入 `interactions.md` 查业务调用。                                                    |
| `.evidence/markdown.json`                         | 按范围和输入摘要[离线重建 Markdown](../reference/cli#render)。                                                           |
| `.evidence/stories/stories.json`                  | 查阅生成故事和旅程文档所用的发布数据。                                                                                   |
| `.evidence/delivery/release/interaction-map.json` | 查看哪些角色能发起询价、各状态可出现的 HAL 链接和错误码分类。                                                            |
| `.evidence/stories/story.md`                      | 逐步核对业务故事及其对应的 `operationId` 和 HAL 关系。                                                                   |
| `.evidence/stories/journeys.md`                   | 本例使用固定的询价报价前置，未单独声明旅程。可在专栏订阅示例查看分幕旅程。                                               |

## 第四步：在桌面工作台核对同一笔订单

1. 启动桌面工作台（已安装安装包可直接打开应用；源码环境运行 `pnpm desktop`）。
2. 在首页点击「打开本地项目」（`Cmd/Ctrl+O`），选择 `examples/commodity-rfp`。
3. 按 `Cmd/Ctrl+3` 打开「业务流」，选择「经询价报价签约」。
4. 在中央剧本展开订单步骤，再展开「系统自动核定 / 带出」，核对数量、单价与 CEL 派生出的总价 `15,000` 分。
5. 按 `Alt+D` 打开交付中心，浏览投影出的路由端点、验收用例覆盖率与模型阶段门禁状态。

## 运行 HTTP 黑盒验收

完成静态检查与故事推演后，还可以直接用 `examples/commodity-rfp` 自带的零依赖参考后端跑通真实 HTTP 黑盒验收：

```sh
# 终端 1：启动零依赖参考后端（默认端口 8080）
pnpm example:commodity-rfp:server

# 终端 2：加载只供本地使用的两个测试主体，运行主流程与 422 拒收验证
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

或者运行一条自动化验收命令，在临时端口拉起服务并验证当前验收计划：

```sh
pnpm example:commodity-rfp:accept
```

## 下一步

- 想从零用自然语言和 AI 起草一个新模型？继续 [十五分钟建立第一个模型](./first-model)。
- 想把导出的 `.evidence/` 切片直接喂给编码助手增量开发？阅读 [用 Evidence 驱动 AI Coding](../how-to/ai-coding-workflow) 或 [端到端实录](./ai-coding-walkthrough)。
- 想了解跨合同角色扮演、契约演进或分服务验收？浏览 [分级案例与工作流](./examples)。
- 想让验收运行器请求你自己的测试后端？查看 [接入 CI 契约与验收门禁](../how-to/ci-gates)。
