# 履约建模案例

每个目录都是可由桌面工作台打开的 Evidence 项目。按下表顺序阅读，可以从一笔付款的请求与确认，逐步追踪跨协议、跨阶段和共享凭证的履约过程。

| 案例 | 业务问题 | 可以追溯的事实 |
| --- | --- | --- |
| [内容专栏订阅与第三方代付](column-subscription/README.md) | 读者委托第三方付款，平台凭什么开通专栏？ | 同一支付凭证在代付协议中证明划款，在订阅协议中用作到账依据。 |
| [商品询价与订单签约](commodity-rfp/README.md) | 订单一定要先报价吗？ | 两个独立故事分别从报价和直接签约进入同一订单，按数量与单价派生总额。 |
| [在线视频会员订阅服务](video-vip-membership/README.md) | 续期与冷静期退订分别依据哪一笔记录？ | 从首期开通回执继续续期，或从同一步分叉，按原支付流水退款。 |
| [三方货运调度与托运履约](freight-dispatch/README.md) | 交货晚了，谁签收、如何扣运费、按多少开票？ | 从司机的卸货时间和货主签收回执追溯平台结算额、付款和发票。 |
| [组织内部绩效协议](performance-agreement/README.md) | 同一成果如何核销两项指标？ | 一次登记关联季度与年度申请，季度锁账再引用复核回执。 |

各目录中的 `.evidence/model/` 保存实体、关系、CEL 规则与故事。`.evidence/delivery/release/openapi.json` 和 `.evidence/acceptance/` 分别保存导出的接口契约与 Bruno 集合。在仓库根目录执行 `pnpm nx build cli` 和 `pnpm examples:verify` 可逐一核对五个案例。单个案例的 README 提供故事回放和作用域核验命令。

对接测试服务时，可用 `--filter` 单独执行一条完整故事。例如，`pnpm evidence test --workspace examples/freight-dispatch --filter late-settlement --target "$TEST_URL"` 会从询价开始重放分叉前的步骤。主故事与分叉共用前段凭证编号，分别在空的测试账本上运行即可比较两次结算结果。
