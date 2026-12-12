# 三方货运调度与托运履约

## 业务背景

货主、司机和撮合平台如何就同一车货核对运费？运单记录装卸地点、交付截止时间和约定运价。平台根据卸货与签收回执结算，按实付运费开票。

## 核心建模模式

| 协议或磋商     | 参与方         | 权责与凭证                                                                         |
| -------------- | -------------- | ---------------------------------------------------------------------------------- |
| 货源撮合询价   | 货主、司机     | 货主发布装卸地点，司机报出基础运价、附加费并承诺送达时间。                         |
| 货物托运合同   | 货主、司机     | 按中选报价签发运单。平台回调确认派车，司机登记装货封签和卸货时间，货主核验后签收。 |
| 运费结算与开票 | 货主、撮合平台 | 以货主签收回执指定待结算运单。平台核对逾期扣款，收到运费后按实付金额开票。         |

`waybill-fulfillment` 记录从发布货源到按期签收；`late-waybill-fulfillment` 在 `unload`（申请送达）处分叉并记录延迟签收。两条结算故事分别引用对应的签收凭证，不再重演托运。基础运费 800 元，装卸附加费 50 元，约定 8 月 3 日 09 时（UTC）前送达。逾期每开始一个 24 小时区间扣 25 元，累计以运单总运费为限。

| 故事                 | 实际卸货    | 应付及票面金额                                      |
| -------------------- | ----------- | --------------------------------------------------- |
| `on-time-settlement` | 提前 8 小时 | 运费 85,000 分，扣款 0 分，发票 85,000 分。         |
| `late-settlement`    | 晚 26 小时  | 运费 85,000 分，按两天扣 5,000 分，发票 80,000 分。 |

撮合服务按装卸地点和送达期限匹配运力，在派车回调中返回平台派车流水号。Bruno 验收会核对这笔流水，以及实际送达时间、签收编号、扣款、付款和发票金额。验收层自动验证自行填写 `paid_minor` 拒绝为 HTTP 422，以及对同一申请重复开票拒绝为 HTTP 409。

## 产物流转与探索入口

- [完整故事报告](.evidence/stories/story.md) · [OpenAPI 3.1 契约](.evidence/delivery/release/openapi.json) · [HTTP 验收套件](.evidence/acceptance/evidence-acceptance.json)

## 运行案例

先在仓库根目录完成 `pnpm install` 和 `pnpm nx build cli`，然后执行以下三条命令。

```sh
pnpm evidence check --workspace examples/freight-dispatch --scope ecd39f3c-6a46-51da-b5b3-598899394175 --scope 9f3d2feb-1bfc-565e-b476-fe3ab2c1ab0f
pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement
pnpm evidence export --workspace examples/freight-dispatch --verify
```

## 只验收结算服务

```sh
pnpm example:freight-dispatch:accept-scoped
```

命令分别为准时结算、逾期结算和延迟送达旅程启动独立的内存账本。`--scope` 选取结算步骤并保留依赖，`--stub-map` 将上游挂单和托运上下文转到替身。结算服务根据签收编号向上游查询卸货事实，自行计算扣款、应付运费和开票金额。两个服务各自提供 `GET /`，结算方可沿 `ev:freight-settlements` 分页核对账单。

也可分别在两个终端启动 `node examples/freight-dispatch/reference-servers/waybill-service.mjs` 和 `node examples/freight-dispatch/reference-servers/settlement-service.mjs`，再用下方命令验证。两个服务仅监听本机，使用内存账本；重复演示前请重启服务。

```sh
pnpm evidence test --workspace examples/freight-dispatch --target http://127.0.0.1:8092 --scope 9f3d2feb-1bfc-565e-b476-fe3ab2c1ab0f --stub-map examples/freight-dispatch/reference-servers/stubs.json --tier happy --filter late-settlement
```

## 在桌面端体验

打开 `examples/freight-dispatch`，按 `Cmd/Ctrl+3` 进入业务流。在 `waybill-fulfillment` 的 `unload` 步骤进入 `late-waybill-fulfillment`，再对照 `on-time-settlement` 与 `late-settlement` 的结算和发票。可展开前置事实查看各自引用的签收回执。卡片按当前模型的规则显示，也可以用「和 AI 一起续写异常分支」讨论尚未建模的情况。
