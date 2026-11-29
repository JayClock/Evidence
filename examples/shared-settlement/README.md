# 共享结算：一笔收入同时核销季度与年度指标

业绩负责人和财务控制方签署《绩效协议》。业绩负责人可以发起多个季度指标请求，每份协议有一个年度指标请求。财务将已入账的收入登记一次，凭证保留业务流水、CNY 分金额，以及本次核销的**请求实例 ID**。同一笔收入分别计入季度和年度指标。

`credit-quarter-and-year-once` 在同一协议下建立 Q1 和年度请求，提交一份共享收入凭证，然后单独锁定 Q1。季度、年度窗口分别为 90 天和 365 天，以服务时间为准。一笔在时窗内登记的足额收入满足两个指标。随后财务带上季度指标 ID 发起锁账复核，沿用该季度的截止时刻。业绩负责人核对收入并出具回执。财务据此在该季度指标下确认锁账，凭证同时引用复核回执和已登记的收入。

| 操作     | 路径                                                                             | 语义                                                                |
| -------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| POST     | `/performance-agreements`                                                        | 签署绩效协议                                                        |
| POST     | `/performance-agreements/{contractId}/quarterly-targets`                         | 新增一个季度指标                                                    |
| POST     | `/performance-agreements/{contractId}/annual-target`                             | 建立唯一年度指标                                                    |
| **POST** | `/revenues`                                                                      | 唯一的收入登记入口；Body 的 `request_ids` 同时包含季度与年度请求 ID |
| **GET**  | `/revenues/{revenueId}`                                                          | 顶层权威凭证，也是 `201 Location` 和 HAL `self`                     |
| **GET**  | `/performance-agreements/{contractId}/quarterly-targets/{targetId}/revenues`     | 从季度实例反向查关联收入                                            |
| **GET**  | `/performance-agreements/{contractId}/annual-target/revenues`                    | 从年度单例反向查关联收入，不需要年度路径参数                        |
| POST     | `/performance-agreements/{contractId}/quarter-closes`                            | 财务针对一个季度指标发起锁账复核                                    |
| POST     | `/performance-agreements/{contractId}/quarter-closes/{closeId}/confirmation`     | 业绩负责人确认已复核收入                                            |
| POST     | `/performance-agreements/{contractId}/quarterly-targets/{targetId}/confirmation` | 财务确认该季度锁账                                                  |

反向路径只提供 GET；两个 HAL 集合嵌入的收入项都指向同一条顶层凭证。服务仍须校验请求 ID 的业务关联和角色权限，不能把链接或数组形状当成授权。共享结算故事使用已知的调用方业务 ID，使两次归属可在验收中精确比对。

## 编译与核验

从仓库根目录运行：

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/shared-settlement --scope context.performance
pnpm evidence export --workspace examples/shared-settlement
pnpm examples:verify
```

[OpenAPI](.evidence/delivery/release/openapi.json) 和 [Bruno 集合](.evidence/acceptance/bruno.json) 均由 CLI 生成。验收流校验单笔登记、关联 ID 列表和锁账依据；两个反向 GET 由契约回归测试覆盖。此目录不提供后端，可用 `pnpm evidence test --target <URL> --workspace examples/shared-settlement` 验证实现了契约的测试环境。
