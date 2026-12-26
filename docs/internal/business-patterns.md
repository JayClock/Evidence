# 内置业务模式 v2 与匹配响应 v2

[发布记录](../../CHANGELOG.md) · [MCP 工具](../../apps/docs/reference/mcp-tools.md) · [私有目录决策](private-pattern-catalogs.md) · [#63](https://github.com/evidence-modeling/Evidence/issues/63)

## 迁移范围

旧响应没有版本号。发布记录中首次包含此变更的版本开始，`match_business_archetype` 和传入材料的 `get_modeling_bootstrap_context` 在响应根部返回 `matchVersion: 2`。目录知识按 `catalogVersion` 独立修订，工作区、FM、故事与交付格式不变。没有材料时，起点工具仍只返回焦点和模型。模型库保留数组接口 `matchBusinessArchetype`，需要局部建议时改用 `matchBusinessPatterns`。

以 `{"summary":"询价"}` 为例，v1 为

```json
{
  "matches": [
    {
      "example": "commodity-rfp",
      "title": "商品询价采购",
      "spine": "询价 → 报价 → 签约 → 到货验收",
      "assumption": "以报价还是签单为价格依据"
    }
  ]
}
```

v2 保留这一行的四个字段。仅凭询价不选择有效期模式，另列一个可拒绝的问题。

```json
{
  "matchVersion": 2,
  "catalogVersion": 2,
  "businessBrief": "询价",
  "matches": [
    {
      "archetypeId": "goods-procurement",
      "example": "commodity-rfp",
      "title": "商品询价采购",
      "spine": "询价 → 报价 → 签约 → 到货验收",
      "assumption": "以报价还是签单为价格依据",
      "source": "builtin",
      "evidence": ["询价"],
      "reason": "可对照采购中的定价与签约环节。"
    }
  ],
  "patterns": [
    {
      "patternId": "request-quote",
      "title": "询价报价",
      "spine": "提出需求 → 报价 → 确认是否采纳",
      "roles": ["询价方", "报价方"],
      "questions": ["最终价格以报价还是签约记录为准？"],
      "source": "builtin",
      "evidence": ["询价"],
      "reason": "签约前可能需要确认报价依据。"
    }
  ],
  "questions": ["是否有有效期，若有从何时起算、何时截止？"]
}
```

仓库内两个 MCP 生产者直接使用核心匹配。桌面工具叙述、录制回执、打包冒烟和 Agent 评测主要按工具名识别调用。文档中的案例链接是导航。检查仓库与 GitHub 组织内可检索的工具名，没有发现外部消费者按 `example` 解析的证据，不能排除私有客户端。严格解码器需先接受新增字段，优先读 `archetypeId`，读历史记录时按下表转换 `example`。v2 全程保留该弃用键，不能按它拼路径。删除须另发破坏性版本、通知调用者并提供回退办法。旧客户端若依赖固定排名，应在切换前回放下列样本。

## 身份对照与结构依据

[旧五元组](https://github.com/evidence-modeling/Evidence/blob/713dcb7fb16bc80c08d0d581b28aec3688d7af80/libs/evidence-model-core/src/archetypes/businessArchetypes.ts)保留各项原始标题、关键词、主线和假设。[离线对照集](../../libs/evidence-model-core/src/archetypes/businessArchetypes.spec.ts)冻结旧词表和同分顺序。[目录](../../libs/evidence-model-core/src/archetypes/catalog.ts)列出当前适用意图、候选角色和问题。修订显示文案、仓库名或示例路径不改变稳定 ID。

| v1 `example`               | `archetypeId`        | 范式           | 可参照的局部结构与限制                                                         |
| -------------------------- | -------------------- | -------------- | ------------------------------------------------------------------------------ |
| commodity-rfp              | goods-procurement    | 商品询价采购   | 询价报价或直接签约，有效期需另核对                                             |
| freight-dispatch           | freight-transport    | 货运派单       | 结算引用托运凭证，不把承运和结算合并                                           |
| insurance-claim            | insurance-settlement | 保险理赔       | 独立评估可提供核验凭证，不是所有理赔都需要第三方                               |
| sprint-delivery            | iterative-delivery   | 迭代交付       | 同一清单逐项登记成果                                                           |
| video-vip-membership       | video-entitlement    | 视频会员       | 冷静期退款申请和退款回执，不能推广具体时限                                     |
| column-subscription        | content-subscription | 专栏订阅       | 跨合同分成抵扣、断更退款，需分别确认                                           |
| performance-agreement      | goal-assessment      | 绩效协议       | 一证多目标不等于分项交付，本批没有对应的核销模式                               |
| multi-channel-retail       | retail-order         | 多渠道零售     | 发货逾期后退回货款，依据需确认                                                 |
| venue-booking-cancellation | venue-reservation    | 场地预约与取消 | 取消后条件退款，不沿用退费比例                                                 |
| saas-usage-billing         | metered-billing      | 用量计费       | 账期归集，费率不随结构带出                                                     |
| home-renovation            | renovation-project   | 住宅装修       | 设计提案有效期。已将旧主线的阶段付款改为施工交付和验收，锁定故事未证明多次付款 |
| lab-testing-commission     | laboratory-service   | 检测委托       | 异步取得结果，核对资格时限                                                     |

## 首页和起草工具如何保持同步

范式和局部模式在核心目录中维护。首页从 `businessCatalog` 读取标题、主线、待确认问题和组合关系。新增范式会出现在全部范式中，只需在推荐顺序变更时调整 `starterCatalog.ts` 中的 `featured`。新增模式可以独立参与筛选和组合起草。首页与两个 MCP 工具都用 `matchBusinessPatterns` 匹配原文，修改词表时更新 `catalogVersion` 和中英文工具参考。

目录第 2 版将单独的「报价」保留为局部询价报价线索。要推荐商品询价采购，还需要采购、询价等依据。设计外包即使提到报价也不自动采用采购合同。首页只在用户主动选用模板时创建带示例条款的模型。范式主线、模式组合和示例材料都先填入起草区，用户可以在提交前修改。

- 维护原文示例时修改 `libs/evidence-model-core/src/archetypes/presets.ts`。`patternIds` 标记原文支持的结构，允许为空。首页和 Promptfoo 按同一个 ID 取得原文。评测标准保留在 `libs/evidence-evals/promptfoo/cases/homepage-presets.yaml`。
- 增加可直接创建的模板时，在 `libs/evidence-model-core/src/starterModelRegistry.ts` 登记资源并将同名 JSON 放入 `apps/desktop/starter-models/`。保留案例来源与许可。桌面和 CLI 共用这份清单。运行 `apps/desktop/src/main/starterModels.spec.ts` 校验模板，核对业务对象、关系、规则和故事。
- 需要「查看案例」入口时，在 `libs/desktop/contracts/src/projectExamples.ts` 用范式 ID 登记锁定提交的 GitHub 地址。不要从显示名称或旧版 `example` 字段生成链接。

## 回归口径

在未检出 `examples/` 的工作区执行以下命令。第一条的 `before` 和 `after` 表只统计范式。第二条核对工具实际返回和只读性。

```sh
pnpm exec vitest run libs/evidence-model-core/src/archetypes --silent=false --reporter=verbose
pnpm exec vitest run libs/evidence-mcp/src/server/toolset.spec.ts libs/evidence-mcp/src/server/modelTools.spec.ts
```

同一组 26 条人工标注短材料中，17 条有首选范式，含两条中英文租赁复合材料，共 19 个应命中范式。另有 3 条只需局部模式，6 条不应返回候选（含空白）。非预期 ID 一律按误报处理。v1 按小写子串计数并按目录顺序打破同分，v2 取不重叠短语，保留原文，按不同短语数降序、稳定 ID 升序展示。重复短语只计一次。两版范式上限均为 3。局部模式独立排序，展示前 6 个，截断不自动补进问题或模型。复合租赁需要 3 个局部模式，加上明确有效期、阶段交付和跨合同引用时需要 6 个。另用 10 个同时命中的输入验证截断。这个上限是阅读取舍，未做用户偏好实验。

| 指标                         |       v1 |  v2 |
| ---------------------------- | -------: | --: |
| 首选正确 / 17                |       15 |  17 |
| 覆盖 / 19                    |       17 |  19 |
| 漏掉的范式                   |        2 |   0 |
| 多报的范式                   |        9 |   0 |
| 无候选材料中误报 / 6         |        2 |   0 |
| 否定或冲突仍带出报价主线 / 3 |        3 |   0 |
| 局部模式覆盖 / 19            | 无此输出 |  19 |

- 旧版漏掉“送检”和“托运结算跨合同引用签收回执”。对“更新目标和内容，取消提醒”和 `restore a collaboration disclaimer and a sample` 各多报三个范式，另有三条直接签约材料错误提示报价。新版在该组没有首选退化。以低召回换取较少误报的例子是单独的 `claim`、`sample`、`目标`、`内容` 不再触发范式。需要提供险种、实验室或业务动作等上下文。
- 对租赁只提示退还条件和押金收管缺口，尚无独立押金托管或租赁范式。两版都没有证据支持复制采购的 48 小时或给自检强加第三方。离线测试还注入错误期限、角色和金额检查失败原因。候选层的风险与生成草稿的错误分别统计。
- 样本用于回归，不能估计真实材料分布下的准确率。否定只识别短语附近的明确措辞，不做跨句指代或合同解释。遇到相反表述应回读原文。真实模型首轮起草评测未运行，没有模型端通过率。运行条件、输出和审阅方法见 [Agent 评测](../../libs/evidence-evals/README.md)。
