# 官网改版设计与源文件交付

客户委托设计工作室改版官网首页和产品页，合同总价 2 万元。工作室收到一半定金后提交首稿，按客户意见修改两轮。客户确认 V3 定稿并付清尾款后，工作室交付可编辑的源文件。

`journey.redesign` 把询价、签约与定金、首稿、改稿与定稿、尾款、源文件交付六个故事串成 17 步。日期和时限均为演练数据，样例从每次通知发出时开始计时。

`assumption.review-schedule` 将计时起点保留为待确认项。普通导出和验收不受影响；严格卡口会拒绝该模型，直到确认沿用通知发出时计时，或按实际约定修订模型。

## 核对四条拒收规则

| 尝试的操作                           | 规则                          | HTTP 响应 |
| ------------------------------------ | ----------------------------- | --------- |
| 签约后未付定金就要求交稿             | `rule.require-deposit`        | 409       |
| 要求第三轮免费大改                   | `rule.free-revision-limit`    | 422       |
| 客户尚未定稿就要求结算尾款           | `rule.balance-after-approval` | 409       |
| 已开结算单但尾款尚未到账就索要源文件 | `rule.files-after-balance`    | 409       |

三个前置条件反例用 `basedOn` 指定回放到哪一步。免费大改反例用 `inputs` 把轮次改为 3。验收套件根据规则种类生成状态码和错误码，同时核对响应中的 `failedRuleRef`。

[端到端旅程](.evidence/stories/journeys.md) · [故事报告](.evidence/stories/story.md) · [OpenAPI 3.1](.evidence/delivery/release/openapi.json) · [Bruno 规则反例](.evidence/acceptance/20-rule-counterexamples/)

## 运行案例

在仓库根目录执行 `pnpm install` 和 `pnpm nx build cli` 后，运行以下命令。最后一条会启动本地 HTTP 测试服务并回放完整验收套件。

```sh
pnpm evidence check --workspace examples/network --scope 079a173e-b1b3-587c-a505-162c2242afe8
pnpm evidence story --workspace examples/network --flow journey.redesign
pnpm evidence export --workspace examples/network --verify
node tools/examples/check-domain-stubs.mjs network
```
