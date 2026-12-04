# 从商品订单开始学履约建模法

七个工作区都带有模型、故事和已导出的 HTTP 契约。在仓库根目录运行 `pnpm install` 和 `pnpm nx build cli`，进入下表的案例说明即可复制三条命令。桌面端选择包含 `.evidence/` 的案例目录。

| 学习梯度 | 案例 | 播放故事时核对的问题 |
| --- | --- | --- |
| L1 · 入门 | [商品询价与订单签约](commodity-rfp/README.md) | 经报价签约和直接签约怎样共用同一种订单？12 件 × 1,250 分的总价由谁核定？ |
| L2 · 多入口 | [家庭装修服务](home-renovation/README.md) | 合同如何留下第二轮设计的依据？标准套餐和直接签署怎样接到同一条开工流程？ |
| L2 · 一对多 | [研发敏捷迭代交付](sprint-delivery/README.md) | 一次认领后，怎样逐条确认两份用户故事？ |
| L2 · 多对一 | [组织内部绩效协议](performance-agreement/README.md) | 一笔交接成果怎样同时核销年度和季度指标？ |
| L3 · 跨协议凭证 | [内容专栏订阅与第三方代付](column-subscription/README.md) | 支付机构的划款回执凭什么允许平台开通专栏？ |
| L3 · 共享标的物 | [在线视频会员订阅与自动续费](video-vip-membership/README.md) | 两份协议怎样引用同一套餐？关闭授权后由哪笔流水退款？ |
| L3 · 跨协议结算 | [三方货运调度与托运履约](freight-dispatch/README.md) | 卸货晚了 26 小时，哪份签收凭证改变扣款和票面金额？ |

每个案例的 `.evidence/stories/story.md` 都列出故事中各方的角色和履约凭证。修改模型后，可用 `pnpm evidence story --workspace examples/commodity-rfp --export` 更新[商品询价的故事报告](commodity-rfp/.evidence/stories/story.md)，其他案例换成对应目录即可。

`pnpm examples:verify` 校验全部案例，并核对故事报告与当前模型是否一致。要验收自己的实现，请先启动测试服务，将 `TEST_URL` 设为其 HTTP 地址，再运行例如 `pnpm evidence test --workspace examples/freight-dispatch --filter late-settlement --target "$TEST_URL"`。主故事与分叉会使用相同的前段凭证编号，比较两次结果时分别从空账本开始。
