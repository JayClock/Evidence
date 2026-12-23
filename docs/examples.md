# 分级履约建模案例

[English](examples.en.md) · [返回首页](../README.md) · [在线文档](https://evidence-modeling.github.io/Evidence/guide/examples)

业务案例包含完整模型与导出的故事报告。完整导出生成自包含 OpenAPI 3.1、离线 Scalar 文档、按能力组织的实现卡、研发任务、业务调用说明、HTTP 验收计划及 Bruno 交接材料。从各工作区的 `.evidence/INDEX.md` 开始。

查看已核对的故事步骤与适用边界，可在在线文档[按业务意图查找模式](https://evidence-modeling.github.io/Evidence/concepts/business-patterns#patterns)，也可[按案例反查模式](https://evidence-modeling.github.io/Evidence/guide/examples#patterns-by-example)。

## 获取案例

在桌面端打开自己的工作区，或用内置模板新建项目。查看公开模型时，到下表的案例仓库选择 **Code → Download ZIP**，也可以克隆仓库，再打开包含 `.evidence/` 的目录。订单演进的 `v1` 和 `v2` 是同一仓库中的两个工作区。

如需核对指定快照，请在 Evidence 仓库根目录准备 Git、Node.js 22.22.2 或更新的 22.x 版本和 pnpm，再从 [examples.lock.json](../examples.lock.json) 中选一个或多个名称。省略名称时，命令会显示用法并退出。

```sh
pnpm examples:fetch commodity-rfp
pnpm examples:fetch --check commodity-rfp
```

命令按指定的提交将案例检出到 `examples/`。`--check` 离线核对本地 HEAD 和工作区是否与锁定值一致。干净且已匹配的工作区保留当前分支。切换到不同提交需要干净的工作区和分离的 HEAD。采购锁定快照早于 Spring Boot 应用，本地检出也可能有更新的版本。运行完整应用请查阅[采购案例当前的 README](https://github.com/evidence-modeling/example-commodity-rfp#readme)。

## 前端接入

后端部署前，按[采购签约与场景回放](../apps/docs/guide/examples.md#采购签约与场景回放)选择 TypeScript 类型、本地 HTTP 服务或 MSW。在独立会话中分别回放签约和禁填字段拒绝，验收时切回真实测试服务。

从每个案例的 `.evidence/INDEX.md` 找到自包含 OpenAPI，生成请求和响应类型。服务启动后访问 `GET /`，按当前角色返回的 `_links` 判断可执行的操作，`title` 可供界面文案参考。集合页从 `_embedded` 取数据，沿 `next` 翻页。遇到 `application/problem+json` 时，有 `errors[].pointer` 就定位到表单字段，否则在操作级显示问题。按故事和 `interactions.md` 中的字段责任编写产品测试，由前端团队决定哪些可读字段需要显示。

工作区默认使用 Bearer 认证和偏移分页。各案例的认证和分页设置见其 `.evidence/config.json`。商品询价和专栏订阅演示游标分页。详见[客户端迁移说明](../apps/docs/architecture/api-projection.md)。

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

- 起草练习场提供公开合同、服务蓝图和口头需求，用于练习起草与审阅。[起草练习场 README](https://github.com/evidence-modeling/example-ingestion-playground#readme)
- 订单演进比较 `v1` 和 `v2`，分别验证回归门禁与增量完成门禁。[订单契约演进 README](https://github.com/evidence-modeling/example-order-evolution#readme)
- 货运分服务验收将托运依赖指向独立的 HTTP 端点，专门验证结算。[货运调度 README](https://github.com/evidence-modeling/example-freight-dispatch#readme)
- 完整采购应用提供服务与浏览器验收入口。[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp#readme)

订单和货运案例使用 Node.js 22.22.2 或更新的 22.x 版本。在各自仓库根目录运行 `scripts/install-evidence` 与 `scripts/evidence --version`。输出应为 `evidence/<版本>`，版本与仓库根目录的 `.evidence-cli-version` 一致。业务命令与测试环境以案例 README 为准。

## 独立快照验证

独立作业在临时目录检出指定提交，安装本次运行固定的 CLI 版本，检查已声明的模型范围、流程、故事内容和导出字节。纯材料仓库只检查文件完整性。手动运行时选择一个锁文件中的名称或 `all`，也可打开定时运行记录，下载各案例的结果和日志。应用与浏览器测试由各案例仓库执行，结果中附对应的 Actions 链接。[Evidence 案例验证](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml)
