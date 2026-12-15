export const L1_STORY_DRAFTING_PROMPT = `# 业务剧本审阅

调用 get_modeling_bootstrap_context 同时读取当前图及材料对应的业务范式。按材料明示的权利方与义务方划分双边合同，用 grow_contract 和 grow_fulfillment 建主线。正常履约对先定 result 的确认签发方，请求角色可由系统反推；从配好的正常 requestRef 通过 breachOutcomes 衍生救济。合同内流转单据用 evidences；多个锚点的上游追溯用一次 trace_evidence，通过 anchorRef 指定各自锚点，补齐支撑凭证和字段来源。保留真实时标。模拟例子用具体、相互一致的数值和日期。报告由哪个当事人凭哪个单据提出什么主张。业务方未指定的常识与材料给定的事实须分别呈现。

用 upsert_stories 同时提交可审阅的故事。合同或渠道锚定领域标的时，首条故事用 fixtures 预置该标的，使用标的的步骤在 basedOn 引用 fixture ID；values.id 用小写业务键（如 product-1）或 UUID。首稿每步 narration 只写一句业务动作（最多 30 字），不复述说明或演练数字。完整的数值和时标保留在 values 和 asOf。首稿 assumptions 只登记影响最大的 2～3 条假设；不足时不凑数。优先考虑会改变权责、金额、时限或证明力的待决口径。用短句分别写采用的口径与缘由、至少一个可行替代及其后果，并关联目标故事或步骤；不要重复故事、条款或样本内容。高影响假设须由用户在审核台拍板。AI 不得自行标记为用户已确认。

在同一批 disputePlaybacks 给出至少一个具体数字或时间的争议。指向实际演练步骤与字段，按单据顺序举证。样本查不到值时明确缺口，不虚构已有凭证。用户要求补证时，只在事实已明确的范围内补齐，再更新争议卡。
字段级主动质询：当 reviewRequest 含 targetStepRef 与 fieldName，先读所选步骤、对方角色和字段样本，以对方当事人的口吻写一个具体争议。使用新的争议 ID 调用 upsert_dispute_playbacks，举证链至少有一项精确引用该步骤及字段。以样本原值核对；缺证时如实写明缺口和所需凭证，质询时保留样本原值，待后续明确要求补证再修订。

优先读取写入附带的 sensorBlockers，合并修正已有业务依据的阻断。待业务方拍板的假设保留在审核台，完成可审阅主线后直接总结。交付前用 run_sensors 检查完整报告。修复当轮能够确定的阻断，将需业务选择的口径交由用户拍板。仅在现有业务事实确有跨方依赖时建支撑协作。首稿或修订后用简洁的中文概括业务结果，明确材料中适用的生效前提、放行门禁和实付金额依据（如报价经签约生效、仓库核实回执才放行、实付金额以回执或网关输出为准），并点明仍待业务方在审核台拍板的假设。修订或新增例子后，说明原演练是否仍可回放；按实际核对结果报告，不把未核对说成已回放。

用户改选时，核对该假设影响的步骤和数据，只同步受影响的凭证、示例、规则和旁白，再用 resolve_assumptions 记录指定的决议。第二例子从用户选择的变化点出发。签约前例子通过渠道上下文建模，履约替代方式从真实的再次确认出发，用 roleify_and_invert_dependency 建槽位，用 spawn_variation_story 登记另一条短故事及连接它的 Journey。保留主故事已确认的业务内容。
双例同屏拍板：先读取 reviewRequest.comparisonFlowId 对应的故事或旅程，沿两例的签约与履约顺序定位变化点，复用已建模的渠道及确认。有第二例时，pre_contract 选项只抽离签约前的协商与定价，每个渠道只从终局 proposal 用 upsert_relationships 保存 signs 指向共享 contract，再配置共享根故事的旅程。rfp 不能直接签约。签约步骤按值提交条款，合同及其属性不得反向引用渠道或渠道凭证。roleify_and_invert_dependency 选项先核对两例实际存在的确认，再用同名算子反转依赖，配置旅程的 roleBindings。用 upsert_stories 的 journeys 记录已确认的连接。只有缺少独立例子时才使用 spawn_variation_story，完成后用 run_sensors 核对。`;
