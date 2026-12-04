# 履约建模案例

七个目录都可由桌面工作台打开。下表按业务问题列出故事中可核对的事实，并标明《使用履约建模法实施面向业务设计》中篇 P69–71 的三种跨上下文关联模式。

| 案例 | 业务问题 | 可以追溯的事实 |
| --- | --- | --- |
| [内容专栏订阅与第三方代付](column-subscription/README.md) | 读者委托第三方付款，平台凭什么开通专栏？ | **P70 凭证角色化**。代付协议的划款回执扮演订阅协议的到账凭证。 |
| [商品询价与订单签约](commodity-rfp/README.md) | 订单一定要先报价吗？谁提供付款、发货和开票凭据？ | 直接或经报价签约，按渠道流水对账、按发货单验收、按实付款开票。 |
| [家庭装修服务](home-renovation/README.md) | 如何核对最后选中哪一轮方案？套餐和直接签约怎样开工？ | 定制合同保留原征询和第二轮提案编号。三种签约方式采用相同的开工、交付和验收步骤。 |
| [研发敏捷迭代交付](sprint-delivery/README.md) | 认领一次清单后，怎样核对多个用户故事？ | 两份用户故事确认引用同一清单确认，按故事编号去重核验并按迭代查询。 |
| [组织内部绩效协议](performance-agreement/README.md) | 同一成果如何核销两项指标？ | 一份成果验收确认同时关联季度和年度指标确认，可从两个申请反查。季度锁账另需复核回执。 |
| [在线视频会员订阅与自动续费](video-vip-membership/README.md) | 谁为本期充值提供到账确认？退订后能否继续代扣？ | **P70 凭证角色化、P71 共享标的物**。会员协议和续费协议都引用 `thing.membership-plan`。自动代扣回执扮演充值确认，关闭授权后停止扣款。 |
| [三方货运调度与托运履约](freight-dispatch/README.md) | 如何按实际卸货与签收时间结算？ | **P69 时刻凭证直连**。结算合同直接引用托运协议的卸货和签收回执，逾期分叉验证扣款、实付和票面金额。 |

各目录中的 `.evidence/model/` 保存实体、关系、CEL 规则与故事。`.evidence/stories/story.md` 是可直接阅读的故事报告，可用 `pnpm evidence story --workspace examples/<案例目录> --export` 更新。`.evidence/delivery/release/` 保存接口契约，`.evidence/acceptance/` 保存 HTTP 验收套件，`.github/workflows/` 保存受管门禁。在仓库根目录执行 `pnpm nx build cli` 和 `pnpm examples:verify` 可逐一核对七个案例。各案例的 README 提供故事回放和作用域核验命令。

对接测试服务时，可用 `--filter` 单独执行一条完整故事。例如，`pnpm evidence test --workspace examples/freight-dispatch --filter late-settlement --target "$TEST_URL"` 会从询价开始重放分叉前的步骤。主故事与分叉共用前段凭证编号，分别在空的测试账本上运行即可比较两次结算结果。
