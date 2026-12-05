# 分级履约建模案例

[English](README.en.md) · [返回首页](../README.md) · [在线文档](https://jayclock.github.io/Evidence/guide/examples)

七个可运行工作区均包含完整模型（`.evidence/model/`）、离线故事报告（`.evidence/stories/story.md`）、已导出的 OpenAPI 3.1 契约（`.evidence/delivery/release/`）与 HTTP 黑盒验收套件（`.evidence/acceptance/`）。

在仓库根目录执行一次前置构建：

```sh
pnpm install
pnpm nx build cli
```

桌面端点击「打开本地项目」（`Cmd/Ctrl+O`），选择对应案例的根目录（即包含 `.evidence/` 的目录）即可浏览画布、播放故事与推演 What-If 异常假设。

## 按学习梯度浏览

| 学习梯度                    | 案例                                                         | 核心模式与核对重点                                                                                                                                                                                                | 产物快捷入口                                                                                                                            |
| --------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · 入门**               | [商品询价与订单签约](commodity-rfp/README.md)                | 经报价签约与直接签约双入口；CEL 核算总额；HTTP 422 拒收客户端覆盖总价；第三方占位凭证。                                                                                                                           | [故事报告](commodity-rfp/.evidence/stories/story.md) · [OpenAPI](commodity-rfp/.evidence/delivery/release/openapi.json)                 |
| **L2 · 多入口**             | [家庭装修服务](home-renovation/README.md)                    | 同一征询的多轮提案选择（保留第二轮编号）；定制 / 套餐 / 直接签约三条入口汇入同一开工流程。                                                                                                                        | [故事报告](home-renovation/.evidence/stories/story.md) · [OpenAPI](home-renovation/.evidence/delivery/release/openapi.json)             |
| **L2 · 一对多**             | [研发敏捷迭代交付](sprint-delivery/README.md)                | 一次清单认领后逐条登记两份用户故事；按清单编号与迭代窗口去重核验完成规则。                                                                                                                                        | [故事报告](sprint-delivery/.evidence/stories/story.md) · [OpenAPI](sprint-delivery/.evidence/delivery/release/openapi.json)             |
| **L2 · 多对一**             | [组织内部绩效协议](performance-agreement/README.md)          | 一份交接成果同时核销年度与季度指标；锁账前未复核预期拦截并返回 HTTP 409。                                                                                                                                         | [故事报告](performance-agreement/.evidence/stories/story.md) · [OpenAPI](performance-agreement/.evidence/delivery/release/openapi.json) |
| **L3 · 凭证角色化**         | [内容专栏订阅与第三方代付](column-subscription/README.md)    | 通过 `plays_role` 让代付协议的划款回执扮演订阅协议的到账凭证；24 小时窗口超时拦截。                                                                                                                               | [故事报告](column-subscription/.evidence/stories/story.md) · [OpenAPI](column-subscription/.evidence/delivery/release/openapi.json)     |
| **L3 · 共享标的与角色扮演** | [在线视频会员订阅与自动续费](video-vip-membership/README.md) | 两份协议共享套餐标的物；同一参与方扮演不同上下文角色（`Party → role.party`）；代扣确认扮演充值确认（`Evidence → role.evidence`）；权益计算器与支付通道使用 `capability-output`；含多期续费与冷静期 422 退款分支。 | [故事报告](video-vip-membership/.evidence/stories/story.md) · [OpenAPI](video-vip-membership/.evidence/delivery/release/openapi.json)   |
| **L3 · 跨协议结算**         | [三方货运调度与托运履约](freight-dispatch/README.md)         | 结算合同直接引用托运合同的卸货与签收回执；按按时/逾期 26 小时分叉验证扣款与票面金额。                                                                                                                             | [故事报告](freight-dispatch/.evidence/stories/story.md) · [OpenAPI](freight-dispatch/.evidence/delivery/release/openapi.json)           |

## 一键校验与服务验收

- **全量校验 7 个案例**（检查命名规范、动作声明、作用域静态检查、故事报告一致性及产物逐字节同步）：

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
