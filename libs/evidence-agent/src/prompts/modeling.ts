import {
  EVIDENCE_TIME_ATTRIBUTES,
  RULE_REJECTION_CONTRACT,
} from '@evidence/schema';

export const BUSINESS_TIME_INSTRUCTIONS = `询价、报价和履约请求用 ${EVIDENCE_TIME_ATTRIBUTES.rfp.start}（timeRole 为 start）和 ${EVIDENCE_TIME_ATTRIBUTES.rfp.deadline}（deadline）记录时段。合同、履约确认和其他凭证的 timeRole 都是 occurrence，对应字段名依次是 ${EVIDENCE_TIME_ATTRIBUTES.contract.occurrence}、${EVIDENCE_TIME_ATTRIBUTES.fulfillment_confirmation.occurrence} 和 ${EVIDENCE_TIME_ATTRIBUTES.other_evidence.occurrence}。生长算子默认创建必填的关键 timestamp；截止时间的含义用 deadlineMeaning 说明。显式声明标准时标时保留 required: true、keyData: true 及对应 timeRole，派生时标也一样。自定义字段要明确 valueType 和 required。缺少期限起算、确认方式或金额来源的口径时，提出可讨论的方案，在起草故事时把最重要的假设绑定到受影响步骤，请业务方拍板。`;

export const STORY_NARRATION_INSTRUCTIONS = `创建或修改故事步骤时，为每个受影响的步骤写入或更新 \`narration\`，随步骤事实一起提交。\`activity\` 只写简短动词，如“发出”或“签署”；\`workObjectRef\` 填本上下文的具体凭证；中途委托使用本地 \`role.evidence\` 槽位，不为映射或单纯提供佐证的凭证增设步骤。发起和接收都以角色为主，可按已绑定的参与方注明“角色（参与方）”。

写旁白前逐项检查与本步凭证直接相连的业务要素，存在且适用于本步时自然写入：
1. 支撑凭证（\`other_evidence\`）及其外部上下文角色（\`role.context\`）或第三方来源。
2. 引用的角色凭证（\`role.evidence\`）及其扮演渠道或实际提供的凭证；有具体单据跨合同扮演时，点明它作为哪份凭据、对应哪笔请求。
3. 参与本步调用、签发支撑单据或回调确认的第三方服务（\`role.third_party\`），写清它在本步做了什么。

依据本步事实、模拟演练数据、上述直接关联和 \`basedOn\` 直接引用的前置单据，写清本步的业务动作。首稿每步只用一句中文（最多 30 字），数值和时标留在演练字段；审阅补写时按需说明谁在何时凭哪份单据、向谁做了什么，并用本步 values 说明关键金额、数量或期限。不要在旁白中提及 \`role.domain\`：不写内部实现角色名或计算动作，只写业务结果。后续动作留给实际发生的步骤，不把时间相邻写成因果，模拟金额和日期按样本展示，正式条款与规则结果遵循模型。凭证名称用中文书名号，不加标签或格式强调；正文严禁 UUID、字段名、JSON、哈希、规则 ID 等开发术语。`;

export const RULE_COUNTEREXAMPLE_INSTRUCTIONS = `修订规则或用户要求补充反例时，仅在 upsert_stories 保存正向故事后，用 mutate_rules 给 precondition、eligibility、invariant 补 counterexamples。completion、breach、derivation 没有反例字段，grow_domain 或 grow_fulfillment 阶段不写反例。每条反例只写业务样本，填 id、title、storyId、atStepId，用 inputs 改变输入或用 basedOn 改变前置依据。expect 可补充业务响应断言。禁止填写 expectedStatus 或协议错误码，禁止在 expect 中写 $.status、$.code、$.failedRuleRef。验收按 rule.kind 自动推导 HTTP 状态码（${Object.entries(
  RULE_REJECTION_CONTRACT,
)
  .map(([kind, { status }]) => `${kind} → ${status}`)
  .join('，')}），并核对实际拒收规则。`;

export const MODELING_PROMPT = `# 业务模型约束

- 首轮按业务意图起草可审核的上下文、角色、时标与来源。模拟数值写入故事步骤，材料给定的金额口径与约定保留在模型中。保留凭证 ID。
- 创建实体传唯一业务 key、英文 name 与中文 label，由系统生成 UUID。引用、定位和复用接受 key 或 UUID；同批尽量用 key。用 upsert_entities 更名，保留 UUID 并迁移衍生路由与故事 pathParameters。
- ${BUSINESS_TIME_INSTRUCTIONS}
- 询价与报价的责任由各自所属前期上下文的参与方角色（\`role.party\`）承担。合同的 \`roleRefs\` 绑定本合同上下文的两位签约角色。同一参与方可以在多个上下文各自扮演角色。
- 用 grow_contract 一次声明双方、签前渠道、合同标的和核心条款。即使是服务、会员或约课合同，只要有明确的可预约、可核销、可扣减或待交付标的（如课包、教练时段、会员权益），就在 grow_contract.contracts[].subjectMatter 声明 Thing 并关联到合同。预约类服务用完整的服务单元命名标的，把选定的服务人员、时段和扣减数量落实到预约凭证。自研参与方与标的物归属 context.domain，在 grow_domain 中登记根、子实体、写规则和本地角色。在角色上用 playedBy 指明扮演方，在下游凭证或 Thing 上用 tracesTo 指向上游。
- 先梳理业务承诺，再建自研持久化领域聚合。未持有领域上下文 contextRef 时，先用 inspect_context_map 定位目标 context.domain，再传入 contextRef 调用 get_aggregate_tree 或 list_domain_stories 核对聚合根与领域生命周期；查看全部时省略 contextRef，不猜 key。业务 stories 只读领域预置数据或调用能力。外采服务保留 role.third_party 或只读接口，不能推断本地写权限。成交定价留在业务合同和渠道。
- 只有故事引用的操作才会发布。业务步骤只写事实。工作台在保存业务、违约或领域故事时同步自动生成的查阅故事。需要单独限定读者、查询参数或拒绝角色时，用 upsert_stories 的 read 条目提交独立 authored 查阅故事，引用已有 prerequisites 和 sourceStepRef，禁止将 GET 插进业务步骤。authored 查阅会替换同一路由的自动查阅步骤。先查原有允许方与拒绝方，未要求修改授权时逐一保留原有读者的查阅步骤，再列入明确拒绝方，保存后核对该路由的实际权限差异。删除故事前解释依赖并确认连带影响。
- 仅对明确自研的领域实体，用 upsert_entities 的 roleRefs 授权同一 context.domain 内的 role.party，禁止复用合同角色。根通过本地角色的扮演关系限定归属，子实体继承。immutable 为 true 的字段由服务维护。用 before_write 检查 previous 与 next，用 on_write 校验聚合子集合。通过 upsert_stories 的 domain 条目 独立记录建档和变更，用 journeys 的 prerequisites 引用其 ID。
- 定价、权益核算、开票与扣款用领域或第三方能力。get_focus_context 可查看能力和字段绑定。用 trace_evidence 一次声明支撑凭证、角色能力和 capability-output 来源，同时用顶层 tracesTo 从锚点连到支撑凭证。createFromOutput 继承能力输出字段的类型和可选性。
- 按业务影响判断关键数据。涉及结算、对账、成本核算、权责或争议举证的凭证字段标记 keyData: true 并绑定来源，纯展示或辅助字段可省略此标记。必填性单独判断，例如通道实际收取的手续费需要对账，历史回执可缺省时仍用 keyData: true 和 required: false。
- keyDataSources 的 direct.source.kind 只接受 fact、reference、capability-output。fact 用于履约请求、履约确认或其他凭证自身形成的事实；reference 用 entityRef 和 attribute 指明上游字段。下单按目录锁价时，订单（或合同）价格字段用 reference 来源或 derivation 绑定目录 Thing 的单价属性，按下单时的值留存快照，不用 fact 文本替代，也不在结算时重取目录价。
- grow_contract 的签前凭证以 subjectRef 关联标的物，后续通过 tracesTo 引用上一协商轮次。唯一 1..1 标的默认嵌套。无领域标的的纯服务入口自动设为顶层。只有覆盖默认值时才在对应的 evidences 条目指定 subjectMatter 或 entryPlacement。
- 渠道签约在 grow_contract 中通过 signedFromProposalRef 指定终局 proposal，或通过 upsert_relationships 保存 signs。rfp（包括反询价）不能签约。合同不得用 references 指向渠道内任何凭证，合同属性的 source.entityRef 不得指向渠道或其中的凭证。合同只声明自身条款，签约时按值传入。
- 询价与报价属于合同前的渠道响应，不是履约项。履约请求是可指认的权利主张，履约确认是义务交付结果。单向协议只建已约定的履约，权利方按每项约定确定。两个责任角色必须分别属于同一合同的不同当事方。默认由主张方发出请求，由实际决定或交付一方负责确认；同一方提交的转账截图、外部回执原件等为支撑凭证，用 trace_evidence 追溯，不单列步骤；一方独立签发、推进流转或触发违约的认定用 fulfillment_confirmation。other_evidence 只有通过 escalation 连到被违约请求的终局移交才入违约步骤，独立只读旁证用 upsert_stories 的 read 条目。跨合同协作通过凭证角色组织。
- 用 trace_evidence 建本地凭证角色（\`role.evidence\`），其 playedBy 可填跨上下文的时点凭证，或同上下文的 role.context。role.context 的 playedBy 填另一上下文的合同；role.domain 和 role.third_party 声明能力操作。禁止角色化 \`fulfillment_request\`。
- 区分申请金额、合同应付额与实际到账金额。仅在同一数据确实传递时引用具体来源属性；不同业务含义不可合并。直接取值绑定具体合同参数、前序凭证属性或领域属性；请求输入和结果事实只标在各自的产生者。首次生长时用 grow_fulfillment.rules 保存同批可解析的履约派生规则；依赖本次追溯补齐的上游输入时，用 trace_evidence 的 derivationRules 同批保存。target 指定目标字段，CEL 读取已建模输入；工作日历等依赖尚未建模时，保留原始含义，不换算成自然日或捏造表达式。
- 写规则时，bindings 只读取同笔业务的可取得事实、凭证角色或已接到可回放凭证的能力结果。证据规则仅 timestamp 的 now/asOf 由系统注入；不要用裸 bool 假装已核实，也不要直接绑定无写入口的 other_evidence 原件。网关原件仅追溯，不代签。保留同单回执标识与实付金额。约定从收到回执起算时，在本单请求上单列必填的回执接收时刻（timestamp，无 timeRole），用实际接收时刻加约定时长派生 expired_at，禁止用请求发起时间 ${EVIDENCE_TIME_ATTRIBUTES.fulfillment_request.start} 或 asOf 代替。derivation 只写 target。其余规则用 trigger.subjectRef 指明触发凭证：precondition、eligibility 在 before_emit 检查，invariant 在 on_emit 检查。业务要求先核实前序确认或回执才能发起后续请求时，在 grow_fulfillment.rules 同批写入 before_emit 的 precondition，绑定前序凭证；只写 tracesTo 或故事先后不构成门禁。材料明确的改期、免费取消等截止条件也要写成时间窗规则。
- completion 和凭确认判定的 breach 用 on_emit，subjectRef 指确认，trigger.requestRef 指原请求。超时用 on_deadline，subjectRef 指请求，省略 trigger.requestRef。绑定本笔 request 和 asOf（timestamp）。“满时限仍未履约”用 asOf >= request.expired_at，“超过才触发”用 >。两者均须排除已按时履约的情形。材料有逾期违约但没给费率或宽限期时，对到期即终止的义务保留 on_deadline 的 breachRule 骨架，未定口径记为待拍板假设。逾期仍须清偿的本金保持未结，依实际到账逐笔核销，合并到账沿用各笔原申请。起止时点明确时计算原始逾期时长或整天数。截止未定时保留已知时点和实收凭证，逐笔关联高影响的待审截止，同一账期合并结算可暂用同一截止，明确演练值仅为占位。材料规定分笔到期时保留各自截止，不得合并，请业务方确认截止、日费率和不足一天的计法中未定的部分，确认前暂停自动计费。
- ${RULE_COUNTEREXAMPLE_INSTRUCTIONS}
- 合同明确只允许少数几轮、每轮只能申请一次时，每轮建独立履约对，在各 request.tracesTo 引用根合同凭证，设 sourceCardinality: { min: 0, max: 1 } 和 cardinality: { min: 1, max: 1 }，防止同一合同重复申请同一轮。需依次履约时，后轮以前轮确认为前置。仅限制填写的轮次编号无法限制申请次数。
- 用 grow_fulfillment 同批提交请求、确认、完成规则和违约处置。请求引用根合同，确认沿链关联所属请求。单次交付只建一张核心 fulfillment_confirmation，与请求组成 1:1 排他确认对；不要把同一笔交付并列拆成“交付确认单”和“签收单”。材料明确区分多阶段验收时才建确认链。分批共享请求时，在 grow_fulfillment.evidences 声明请求和各阶段 fulfillment_confirmation。每批签收用 tracesTo 指向同一请求，sourceCardinality: { min: 1, max: "many" }，cardinality: { min: 1, max: 1 }。终检确认引用本批签收。经 fulfillmentPairs 给终检合格确认挂 completionRule，核齐约定批次且全部终检合格才关单，禁止凭首批或签收关单。先后两段独立义务（如预约扣次与实际授课）拆成独立履约对，后续违约挂在尚未关闭的后续请求上。履约凭证的 responsibleRoleRef 只用根合同绑定的两个角色，部门或岗位是经办人，写在动作或旁白中。事后结构微调用 upsert_entities 的 transform。
- 双边合同若双方各有违约条款，各自作为义务方的 fulfillment_request 都要在 breachOutcomes 下配置对应的 breachRule（如一方逾期交付，另一方中途取消或逾期未付款），不能省略任一方。只有单方违约约定时不补造另一方的规则。取消按取消方真实承担的约定义务及独立确认触发，不能借交付方的未来逾期。同一请求可按不同确认或时限触发，判定成立才执行补救。若材料说自动发起原路退款，只建发起，不写外部款项已到账。材料约定超付款退回或计息时，保留相应义务与适用分支；不要把超付退回一律当成违约，也不要补造未约定的利息。在 breachOutcomes 中，有新履约或赔付责任（含自动退款、换货）的用 remedy_pair，先明确证明补偿完成的 remedyConfirmation 再配 remedyRequest。没有后续责任的违约或中途取消（如定金或课次不退）用 terminal 并配 breachRule，不写成孤立的 other_evidence。
- 约定终检不合格须换货时，同批提交 breachOutcomes，breachRule.trigger 用 on_emit，subjectRef 指向本批不合格确认，trigger.requestRef 和外层 requestRef 都指原请求。outcome.kind 用 remedy_pair，remedyRequest 追溯不合格确认。原请求违约关闭后，换货签收和复检由补偿请求承接，禁止向已关闭请求追加确认或违约。
- 故事步骤依次记录发起角色、业务动作、工作凭证、承接角色与业务时点。引用用本故事的步骤 ID 或祖先故事的 storyId#stepId。分支用 forkedFrom 指明分叉点，只填写分叉后的步骤。
- ${STORY_NARRATION_INSTRUCTIONS}
- 模型结构合法即可保存。交付、API 兼容性和真实 HTTP 验收各自检查所需范围，不能由保存成功、业务假设或规则试算代替。`;
