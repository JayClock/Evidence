# L4 · 门诊诊疗、处方外配与医保结算

[案例目录](../README.md) · [外配旅程](.evidence/stories/journeys.md#journey-insured-pickup) · [分场景故事](.evidence/stories/story.md) · [OpenAPI 3.1](.evidence/delivery/release/openapi.json) · [Bruno 规则反例](.evidence/acceptance/20-rule-counterexamples/)

医院已经审过处方，药店为什么还要复核？医保已经结算，患者为什么还要付 40 元？从药店发药回执 `USED-04` 倒查，可以找到两家机构分别签署的审核意见、医保核定的 80 元和患者实付的 40 元。**外配回执证明处方已经流转，医保回执证明费用如何分担，只有发药回执证明药店已经交付。**

## 先看同一张处方可以走哪条路

本例以二级医院一次普通门诊为起点。患者挂号，按检查单缴费，取得检查报告后回诊。医师开具处方，医院药师审核。患者的取药选择记录在院方审方凭证的 `external` 字段；它不是药师对用药的判断。

| 故事                                                             | 医院审方               | 后续凭证                                                                                       |
| ---------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------- |
| [院内取药](.evidence/stories/story.md#story-visit-to-pickup)     | `RX-01` 通过，选择院内 | 医院开药费单，患者出示药费回执。取药时同时核对审方意见和药费回执，检查费回执不能替代药费回执。 |
| [审方退回](.evidence/stories/story.md#story-review-returned)     | `RX-03` 未通过         | 保留药师签章并联系开方医师；既不能收费，也不能外配。重开及再次送审不在本例内。                 |
| [院外取药](.evidence/stories/journeys.md#journey-insured-pickup) | `RX-04` 通过，选择外配 | 医院流转处方，不再收取药费。患者在选定药店复核、结算并取药。                                   |

院内分支保留了原来单次门诊的五组请求与确认：检查缴费、检查、处方审核、药费缴纳和取药。**L4 的学习目标**是把跨合同直接引用与凭证角色化放进同一条旅程，并验证其中一方的确认究竟能证明什么。

## 四方为什么拆成三份约定

| 双方                         | 合约入口                                                                           | 谁对什么负责                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 患者 ↔ 医院                 | [门诊挂号单](.evidence/model/entities/evidence-contract--visit.json)               | 医院受理挂号，出具检查报告和审方意见；选择外配时，医院向患者提供外配流转回执。挂号单代表本次服务约定，不假设另签纸质合同。 |
| 参保购药人 ↔ 定点零售药店   | [外配购药单](.evidence/model/entities/evidence-contract--purchase.json)            | 药店核验处方和购药人身份，办理费用分担、收取个人应付部分，交付后登记核销流水。                                             |
| 定点零售药店 ↔ 医保经办机构 | [定点药店医保服务协议](.evidence/model/entities/evidence-contract--insurance.json) | 药店按已有协议申报，医保经办机构核定本笔基金支付额。协议可承接多笔申报，不随每次购药重签。                                 |

同一个就诊人在医院是患者，在药店是参保购药人。同一家药店面对患者时是售药方，面对经办机构时是申报药店。电子处方中心是流转渠道，不另作买卖双方。医师、医院药师和药店药师的专业判断由各自机构负责，模型只追溯结果和签章记录。

## 跟踪外配旅程 `insured-pickup`

1. **医院 → 药店，直接引用。** 患者选定 `STORE-A`。医院留存流转流水 `TRACE-04`，药店[核对外配回执编号、处方号和接收药店](.evidence/model/rules/rule--matching-transfer.json)。医院已审方不能替代药店复核。
2. **药店 → 经办机构，按协议申报。** 药店复核通过，购药人申请分担 120 元药费。申报同时引用本次费用分担申请和已有协议 `AGR-01`。[申报规则](.evidence/model/rules/rule--claim-matches.json)核对申请编号、药店、处方和总额。
3. **经办机构 → 购药单，复用一张回执。** [旅程绑定](.evidence/model/journeys/journey--insured-pickup.json)将 `claim-processing#settled` 返回的医保结算回执 `SET-04` 用作购药单的[费用分担凭证](.evidence/model/relationships/relation--confirmation-claim-role-settlement-proof.json)（`plays_role`）。不另造一张证明，也不把核定金额当成已经拨付到药店的款项。
4. **药店 → 购药人，结清后交付。** [CEL 派生个人应付额](.evidence/model/rules/rule--personal-balance.json)：`12000 - 8000 = 4000` 分。患者出示 40 元支付回执 `CASH-04`，药店核对处方并交付，登记核销流水 `USED-04`。已经付给医院的检查费不参与计算。

在旅程报告里先看第 3 幕第 4 步的费用分担申请，转到第 4 幕看医保申报与回执，再回到第 3 幕第 5 步查看自动算出的个人应付额。

## 验证边界

[17 个规则反例](.evidence/acceptance/20-rule-counterexamples/)检查拒绝状态及 `failedRuleRef`。其中 15 个前置条件冲突预期 HTTP 409，两个金额不合格的请求预期 HTTP 422。

| 阶段                | 应被拒绝的尝试                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 检查与院内取药（6） | 检查单号不符、未出报告就送审、未审就收费、借另一张处方的审核意见收费、仅付检查费就取药、凭另一张处方的回执取药。 |
| 流转与药店复核（4） | 申请外配另一张处方、接收药店不符、错引流转回执、缺少药店复核就申请结算。                                         |
| 基金与个人支付（5） | 申报其他申请、虚增申报总额、基金支付超过总额（422）、错用结算结果、个人少付一分（422）。                         |
| 药店交付（2）       | 医保已结算但个人未付款、支付后改领另一张处方。                                                                   |

在仓库根目录按[案例目录](../README.md)完成前置构建后运行：

```sh
pnpm evidence check --workspace examples/outpatient-dispensing --scope f0e1b49b-989a-5d7e-a572-6f09a162f4a3 --scope 4d120982-63c5-5241-bb5c-4b662c00a71d --scope 967826f9-6dc0-5631-925c-0b65eb6e6682
pnpm evidence story --workspace examples/outpatient-dispensing --flow insured-pickup
pnpm evidence story --workspace examples/outpatient-dispensing --flow visit-to-pickup
pnpm evidence story --workspace examples/outpatient-dispensing --flow review-returned
pnpm evidence export --workspace examples/outpatient-dispensing --verify
pnpm exec vitest run --config libs/evidence-acceptance/vitest.config.mts outpatientDispensing.spec.ts
```

`export --verify` 比对产物；[集成测试](../../libs/evidence-acceptance/tests/integration/outpatientDispensing.spec.ts)验证审方分支互斥，并在本地 HTTP 契约替身上运行购药旅程。替身不连接真实医院、药店或医保平台。导出时的 `API_ROLE_ISOLATED_STEP` 提醒有些操作需要其他角色接续，实际接入时还需验证跨机构入口和权限。

## 资料与教学假设

- [胡皓的三期直播](https://time.geekbang.org/column/article/464880)：门诊图见上篇第 12–15 页、下篇幻灯片第 73 页；按中篇第 113–115 页的方法从凭证反推权责。外配和医保分担是本例扩展。
- [霍邱县人民医院《门诊就诊流程》](http://www.hqyy.com.cn/SortHtml/421/List_1026.html)：挂号、检查缴费、报告和取药。本例选取需要检查后回诊的患者，不要求所有处方都有检查报告。
- [《医疗机构处方审核规范》](https://www.nhc.gov.cn/yzygj/c100068/201807/03df2450431348e18feb3701c199262d.shtml)第 3、4、12 条及[《处方管理办法》](https://www.nhc.gov.cn/fzs/c100048/201808/0278c08ce1f540c5a5a0b9e4eef8a568.shtml)第 31、37、38 条：院内先审后收，调剂后签章。出库单不替代处方签章。
- [国家医保局《关于规范医保药品外配处方管理的通知》](https://www.nhsa.gov.cn/art/2024/10/16/art_104_14246.html)及[江苏电子处方中心业务流程](https://ybj.jiangsu.gov.cn/module/download/downfile.jsp?classid=0&filename=ad3be3097e7f40a6bd06684ccef4c722.pdf)：本例选用已上线电子处方中心的地区，参考患者选店、到店核验和医保结算环节，不将某地的操作顺序当成全国统一要求。
- [国家医保局《零售药店医疗保障定点管理暂行办法》](https://www.nhsa.gov.cn/art/2021/1/8/art_53_4250.html)第 3 条：经办机构与定点药店签订医保协议，是单独建立医保结算合约的依据。

**教学假设**：每次挂号一张普通处方，取药路径确定后不改店、不分次调配。本例只演练仍有个人应付额的结算；80 元是虚构的核定结果，不是报销比例。两小时窗口仅用于演练，不是处方有效期。身份、签章和支付真实性由上游核验；不实现临床决策、待遇计算、基金拨付、退费冲正或全网防重复核销。数据均为虚构，不含病历正文。
