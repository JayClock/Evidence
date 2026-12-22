# 分级履约建模案例

[English](examples.en.md) · [返回首页](../README.md) · [在线文档](https://evidence-modeling.github.io/Evidence/guide/examples)

业务案例包含完整模型与导出的故事报告。完整导出生成自包含 OpenAPI 3.1、离线 Scalar 文档、按能力组织的实现卡、研发任务、业务调用说明、HTTP 验收计划及 Bruno 交接材料。从各工作区的 `.evidence/INDEX.md` 开始。

## 获取案例

14 个业务案例和两个工程工作流各有独立的 GitHub 仓库。体验桌面端时，点击下表中的案例，在仓库页面选择 **Code → Download ZIP** 并解压，也可以直接克隆，例如 `git clone https://github.com/evidence-modeling/example-commodity-rfp.git`。在桌面端点击「打开本地项目」（`Cmd/Ctrl+O`），选择包含 `.evidence/` 的目录。订单演进的 `v1` 和 `v2` 位于同一仓库，分别打开即可。起草练习场提供起草素材。

运行 CLI 演示和参考服务时，先准备 Git 和 Node.js，在 [Evidence](https://github.com/evidence-modeling/Evidence) 根目录执行以下命令。主仓库的 [examples.lock.json](../examples.lock.json) 按本地 `examples/` 下的相对路径记录各示例仓库的完整提交 SHA。

```sh
pnpm install
pnpm examples:fetch
pnpm nx build cli
```

也可以用 `node tools/examples/fetch.mjs` 获取全部案例。只需一个案例时，运行 `pnpm examples:fetch commodity-rfp` 或 `pnpm examples:fetch workflows/order-evolution`，后者会同时获取两个版本。获取对应案例后，下文的 `pnpm` 命令都在 Evidence 根目录执行。

主仓库忽略本地 `examples/` 目录。每个案例都有独立的 Git 历史。再次获取时，只有工作区干净且 HEAD 处于分离状态的仓库才会切换提交。手动检出的分支和本地修改都会保留。用 `pnpm examples:fetch --check` 核对所有案例的提交是否与锁文件一致、工作区是否干净。

## 前端接入

后端部署前，按[采购签约与场景回放](../apps/docs/guide/examples.md#采购签约与场景回放)选择 TypeScript 类型、本地 HTTP 服务或 MSW。在独立会话中分别回放签约和禁填字段拒绝，验收时切回真实测试服务。

从每个案例的 `.evidence/INDEX.md` 找到自包含 OpenAPI，生成请求和响应类型。服务启动后访问 `GET /`，按当前角色返回的 `_links` 判断可执行的操作，`title` 可供界面文案参考。集合页从 `_embedded` 取数据，沿 `next` 翻页。遇到 `application/problem+json` 时，有 `errors[].pointer` 就定位到表单字段，否则在操作级显示问题。按故事和 `interactions.md` 中的字段责任编写产品测试，由前端团队决定哪些可读字段需要显示。

工作区默认使用 Bearer 认证和偏移分页。商品询价、多渠道零售、货运和订单演进的本地参考服务在配置中显式启用了角色与主体请求头。商品询价和专栏订阅演示游标分页。详见[客户端迁移说明](../apps/docs/architecture/api-projection.md)。

## 业务领域案例

| 学习梯度                            | 案例                                                                                             | 核心模式与核对重点                                                                                                                                                                                                | 产物快捷入口                                                                                                                                                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**                       | [商品询价与订单签约](https://github.com/evidence-modeling/example-commodity-rfp)                 | 两条路径都提交货号、数量和单价，经报价签约还要先取得报价动作链接。CEL 核算总额；HTTP 422 拒收客户端覆盖总价；第三方占位凭证。                                                                                     | [故事报告](https://github.com/evidence-modeling/example-commodity-rfp/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-commodity-rfp/blob/main/.evidence/delivery/release/openapi.json)                           |
| **L2 · 时间窗**                     | [场地预订与阶梯退改](https://github.com/evidence-modeling/example-venue-booking-cancellation)    | 按 72 / 24 小时阶梯退押金，已核销拒绝取消，超售后升级并赔付差价。                                                                                                                                                 | [故事报告](https://github.com/evidence-modeling/example-venue-booking-cancellation/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-venue-booking-cancellation/blob/main/.evidence/delivery/release/openapi.json) |
| **L2 · 一对多**                     | [研发敏捷迭代交付](https://github.com/evidence-modeling/example-sprint-delivery)                 | 一次清单认领后逐条登记两份用户故事；按清单编号与迭代窗口去重核验完成规则。                                                                                                                                        | [故事报告](https://github.com/evidence-modeling/example-sprint-delivery/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-sprint-delivery/blob/main/.evidence/delivery/release/openapi.json)                       |
| **L2 · 多对一**                     | [销售绩效协议](https://github.com/evidence-modeling/example-performance-agreement)               | 一份大客户签约凭证同时核销年度与季度销售 KPI；缺少经理复核回执时，锁账请求预期返回 HTTP 409。                                                                                                                     | [故事报告](https://github.com/evidence-modeling/example-performance-agreement/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-performance-agreement/blob/main/.evidence/delivery/release/openapi.json)           |
| **L2 · 规则反例**                   | [官网改版设计与源文件交付](https://github.com/evidence-modeling/example-network)                 | 沿 17 步旅程核对定金、定稿和尾款三个前置条件，以及两轮免费大改的次数限制。                                                                                                                                        | [故事报告](https://github.com/evidence-modeling/example-network/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-network/blob/main/.evidence/delivery/release/openapi.json)                                       |
| **L2 · 周期计费**                   | [SaaS 周期用量计费](https://github.com/evidence-modeling/example-saas-usage-billing)             | 多笔用量按账期核销，超额分档计价，欠费冻结与补缴恢复。                                                                                                                                                            | [故事报告](https://github.com/evidence-modeling/example-saas-usage-billing/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-saas-usage-billing/blob/main/.evidence/delivery/release/openapi.json)                 |
| **L3 · 凭证核验**                   | [保险理赔与复议](https://github.com/evidence-modeling/example-insurance-claim)                   | 核对报案、定损与费用票据，按免赔额、比例和上限赔付，支持拒赔后补件复议。                                                                                                                                          | [故事报告](https://github.com/evidence-modeling/example-insurance-claim/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-insurance-claim/blob/main/.evidence/delivery/release/openapi.json)                       |
| **L3 · 多协议出版协作与凭证角色化** | [内容专栏订阅与多协议出版协作](https://github.com/evidence-modeling/example-column-subscription) | 通过 `plays_role` 统一接入第三方代付与预付费账户双支付渠道；覆盖 `pre_contract` 立项提案门槛、作者创作与跨合同版税抵扣结算、编辑目标驳回重提与周度进度溯源、24 小时超时门禁以及断更退款与作者违约赔付递归边界。   | [故事报告](https://github.com/evidence-modeling/example-column-subscription/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-column-subscription/blob/main/.evidence/delivery/release/openapi.json)               |
| **L3 · 共享标的与角色扮演**         | [在线视频会员订阅与自动续费](https://github.com/evidence-modeling/example-video-vip-membership)  | 两份协议共享套餐标的物；同一参与方扮演不同上下文角色（`Party → role.party`）；代扣确认扮演充值确认（`Evidence → role.evidence`）；权益计算器与支付通道使用 `capability-output`；含多期续费与冷静期 422 退款分支。 | [故事报告](https://github.com/evidence-modeling/example-video-vip-membership/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-video-vip-membership/blob/main/.evidence/delivery/release/openapi.json)             |
| **L3 · 跨协议结算**                 | [三方货运调度与托运履约](https://github.com/evidence-modeling/example-freight-dispatch)          | 结算合同直接引用托运合同的卸货与签收回执；按按时/逾期 26 小时分叉验证扣款与票面金额。                                                                                                                             | [故事报告](https://github.com/evidence-modeling/example-freight-dispatch/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-freight-dispatch/blob/main/.evidence/delivery/release/openapi.json)                     |
| **L3 · 多渠道协商**                 | [多渠道零售](https://github.com/evidence-modeling/example-multi-channel-retail)                  | 多商品组合定价、企业多轮反要约、按签约入口自动带出议定条款；逾期退款与 HTTP 422 覆盖拒绝。                                                                                                                        | [故事报告](https://github.com/evidence-modeling/example-multi-channel-retail/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-multi-channel-retail/blob/main/.evidence/delivery/release/openapi.json)             |
| **L3 · 领域自治与跨上下文**         | [房屋装修招标与施工履约](https://github.com/evidence-modeling/example-home-renovation)           | 房产聚合公开读、归属写、单例户型图与整树 ETag。从房产 URI 发起设计招标，再按中选方案签约与验收。                                                                                                                  | [故事报告](https://github.com/evidence-modeling/example-home-renovation/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-home-renovation/blob/main/.evidence/delivery/release/openapi.json)                       |
| **L3 · 异步检测**                   | [第三方合规检测委托](https://github.com/evidence-modeling/example-lab-testing-commission)        | 资质与采样交接门槛、第三方回调与结果轮询、引用原样品复检。                                                                                                                                                        | [故事报告](https://github.com/evidence-modeling/example-lab-testing-commission/blob/main/.evidence/stories/story.md) · [OpenAPI](https://github.com/evidence-modeling/example-lab-testing-commission/blob/main/.evidence/delivery/release/openapi.json)         |
| **L4 · 四方协作与医保结算**         | [门诊处方外配与医保结算](https://github.com/evidence-modeling/example-outpatient-dispensing)     | 跨三份约定追溯外配处方，核对院内审方与药店复核，以医保结算回执作为费用分担凭证，结清个人应付部分后发药。                                                                                                          | [外配旅程](https://github.com/evidence-modeling/example-outpatient-dispensing/blob/main/.evidence/stories/journeys.md) · [OpenAPI](https://github.com/evidence-modeling/example-outpatient-dispensing/blob/main/.evidence/delivery/release/openapi.json)        |

## 工程工作流专题

- [起草练习场](https://github.com/evidence-modeling/example-ingestion-playground)：用公开合同、服务蓝图和口头需求演练渐进起草。
- [订单契约演进](https://github.com/evidence-modeling/example-order-evolution)：用 `pnpm example:order-evolution:diff` 查看契约变更，用 `pnpm example:order-evolution:accept` 跑回归与增量双门禁。
- [分服务验收](https://github.com/evidence-modeling/example-freight-dispatch)：用 `pnpm example:freight-dispatch:accept-scoped` 把托运依赖映射到 HTTP 测试替身，只验收结算。
- [跨语言验收](https://github.com/evidence-modeling/example-commodity-rfp)：用 `pnpm example:commodity-rfp:accept-python` 对 Python 标准库后端运行同一套验收。

## 一键校验与服务验收

- **全量校验案例库**（检查命名、履约动作、作用域、故事报告与导出同步，并自动运行领域 Stub 和已有的参考服务验收）：

```sh
pnpm examples:verify
```

- **单案例更新故事报告或产物**：

```sh
pnpm evidence story --workspace examples/commodity-rfp --export
pnpm evidence export --workspace examples/commodity-rfp
```

- **对接并验收自己的测试服务**：先启动可重置测试账本的 HTTP 服务并设置 `TEST_URL`，例如仅运行货运逾期分叉场景：

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace examples/freight-dispatch --filter late-settlement --target "$TEST_URL" --verbose
```

> [!TIP]
> 主故事与分支故事往往复用相同的初始业务单据编号；对比两条故事（如 `on-time-settlement` 与 `late-settlement`）的 HTTP 验收结果时，请在两轮测试之间重置测试服务的账本数据。
