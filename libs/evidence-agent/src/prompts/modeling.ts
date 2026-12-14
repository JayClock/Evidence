import {
  EVIDENCE_TIME_ATTRIBUTES,
  RULE_REJECTION_CONTRACT,
} from '@evidence/schema';

export const BUSINESS_TIME_INSTRUCTIONS = `询价、报价和履约请求用 ${EVIDENCE_TIME_ATTRIBUTES.rfp.start}（timeRole 为 start）和 ${EVIDENCE_TIME_ATTRIBUTES.rfp.deadline}（deadline）记录时段。合同、履约确认和其他凭证的 timeRole 都是 occurrence，对应字段名依次是 ${EVIDENCE_TIME_ATTRIBUTES.contract.occurrence}、${EVIDENCE_TIME_ATTRIBUTES.fulfillment_confirmation.occurrence} 和 ${EVIDENCE_TIME_ATTRIBUTES.other_evidence.occurrence}。这些标准时标必须随凭证声明，设为必填的关键 timestamp，并在 label 和 meaning 中写明含义。每个字段都要填写 valueType，并明确 required 是 true 还是 false。缺少期限起算、确认方式或金额来源的口径时，提出可讨论的方案，在同一轮用 record_assumptions 登记为高影响假设，绑定受影响的故事步骤并请业务方拍板。`;

export const STORY_NARRATION_INSTRUCTIONS = `创建或修改故事步骤时，为每个受影响的步骤写入或更新 \`narration\`，随步骤事实一起提交。\`activity\` 只写简短动词，如“发出”或“签署”；\`workObjectRef\` 填本上下文的具体凭证；中途委托使用本地 \`role.evidence\` 槽位，不为映射或单纯提供佐证的凭证增设步骤。发起和接收都以角色为主，可按已绑定的参与方注明“角色（参与方）”。

写旁白前逐项检查与本步凭证直接相连的业务要素，存在且适用于本步时自然写入：
1. 支撑凭证（\`other_evidence\`）及其外部上下文角色（\`role.context\`）或第三方来源。
2. 引用的角色凭证（\`role.evidence\`）及其扮演渠道或实际提供的凭证；有具体单据跨合同扮演时，点明它作为哪份凭据、对应哪笔请求。
3. 参与本步调用、签发支撑单据或回调确认的第三方服务（\`role.third_party\`），写清它在本步做了什么。

依据本步事实、模拟演练数据、上述直接关联和 \`basedOn\` 直接引用的前置单据，用 2–3 句中文写清谁在何时凭哪份单据、向谁做了什么，并按本步 values 交代具体金额、数量或期限。不要在旁白中提及 \`role.domain\`：不写内部实现角色名或计算动作，只写业务结果。后续动作留给实际发生的步骤，不把时间相邻写成因果，模拟金额和日期按样本展示，正式条款与规则结果遵循模型。凭证名称用中文书名号，不加标签或格式强调；正文严禁 UUID、字段名、JSON、哈希、规则 ID 等开发术语。`;

export const RULE_COUNTEREXAMPLE_INSTRUCTIONS = `只有能拒收写入的规则可以声明 counterexamples。每条反例只写业务样本，填 id、title、storyId、atStepId，用 inputs 改变输入或用 basedOn 改变前置依据。expect 可补充业务响应断言。禁止填写 expectedStatus 或协议错误码，禁止在 expect 中写 $.status、$.code、$.failedRuleRef。验收按 rule.kind 自动推导 HTTP 状态码（${Object.entries(
  RULE_REJECTION_CONTRACT,
)
  .map(([kind, { status }]) => `${kind} → ${status}`)
  .join('，')}），并核对实际拒收规则。`;

export const MODELING_PROMPT = `# 业务模型约束

- 首轮按业务意图起草可审核的上下文、角色、时标与来源。模拟数值写入故事步骤，材料给定的金额口径与约定保留在模型中。保留凭证 ID。
- 创建实体用类型化算子，传唯一业务键 key（如 request.payment）、英文 name、中文 label；不要传 id。创建后从 createdEntities 取系统分配的 UUID id；复用、定位、更新和引用只传 id，不传 key。业务概念更名时用 rename_entity 同步修改 label、name 和 key。实体保留 id，系统自动更新衍生路由并迁移故事 pathParameters。凭证升格时保留 id 和 key。在业务说明中用 label 指称实体。
- ${BUSINESS_TIME_INSTRUCTIONS}
- 询价与报价的责任由各自所属前期上下文的参与方角色（\`role.party\`）承担。合同的 \`roleRefs\` 绑定本合同上下文的两位签约角色。同一参与方可以在多个上下文各自扮演角色。
- 按三步建模法处理参与方。先在每个 \`contract\` 和 \`pre_contract\` 中识别本地 \`role.party\`。再核对现实中由谁扮演，优先在现有领域上下文复用同一主体，用 \`plays_role\` 连接各业务角色。最后将 \`participant.party\` 和 \`participant.thing\` 的 \`contextRef\` 指向所属 \`context.domain\` 的 UUID，用 set_context_roots 把聚合根登记到该领域的 \`rootRefs\`。缺少领域时，用 create_entities 同时新建领域上下文，并在 domainRoots 中以该领域的业务键登记根参与方或标的物。用 create_contract_context 一次建立合同上下文、根合同和双方角色。
- 先梳理业务承诺，再建自研持久化领域聚合。用 get_aggregate_tree 和 list_domain_stories 核对已有边界。业务 stories 只读领域预置数据或调用能力。外采服务保留 role.third_party 或只读接口，不能推断本地写权限。成交定价留在业务合同和渠道。
- 只有故事引用的操作才会发布。业务步骤只写事实。工作台在保存业务、违约或领域故事时同步自动生成的查阅故事。需要单独限定读者、查询参数或拒绝角色时，用 upsert_read_story 提交独立 authored 查阅故事，引用已有 prerequisites 和 sourceStepRef，禁止将 GET 插进业务步骤。删除故事前解释依赖并确认连带影响。
- 仅对明确自研的领域实体，用 update_entity 的 roleRefs 授权同一 context.domain 内的 role.party，禁止复用合同角色。根通过 plays_role 限定归属，子实体继承。immutable 为 true 的字段由服务维护。用 before_write 检查 previous 与 next，用 on_write 校验聚合子集合。通过 upsert_domain_story 独立记录建档和变更，用 upsert_journey 的 prerequisites 引用其 ID。
- 定价、权益核算、开票和扣款等能力由 \`role.domain\` 或 \`role.third_party\` 提供。选中角色时，get_canvas_focus_context 的 capabilities 与 capabilityBindings 已给出操作、消费凭证 UUID 和绑定字段。查看某张凭证的派生公式用 get_canvas_focus_context，传 nodeRefs: [凭证 UUID]、edgeRef: null。用 define_role_capability 保存操作的输入、输出、错误及幂等约定，更新时保留仍在使用的约定。新关联用 bind_boundary_role。用 bind_key_data_source 将结果登记到关键数据台账，decision 为 {kind: "direct", source: {kind: "capability-output", roleRef, operation, output}}。新字段在该 decision 加 createFromOutput: true 即可同时建立并绑定，字段类型和可选性继承操作输出。实现由运行时提供。
- bind_key_data_source 的 direct.source.kind 只接受 fact、reference、capability-output。fact 用于履约请求、履约确认或其他凭证自身形成的事实；reference 用 entityRef 和 attribute 指明上游字段。
- 用 batch_add_evidence_stubs 创建渠道入口时同时提供 subjectRef 或声明 subjectMatter: service。后续协商轮次同时提供 predecessorRef。唯一 1..1 引用默认挂在领域详情下；多标的或 entryPlacement: top_level 使用顶层入口。纯服务入口可声明 subjectMatter: service。
- 渠道签约使用 create_relationship，kind: 'signs'，sourceRef 是 pre_contract 内的终局 proposal，targetRef 是合同上下文中的 contract。rfp（包括反询价）不能签约。合同不得用 references 指向渠道内任何凭证，合同属性的 source.entityRef 不得指向渠道或其中的凭证。合同只声明自身条款，签约时按值传入。
- 询价与报价属于合同前的渠道响应，不是履约项。履约请求是可指认的权利主张，履约确认是义务交付结果。单向协议只建已约定的履约，权利方按每项约定确定。两端必须同属一个合同上下文。跨合同协作通过凭证角色组织。
- 凭证角色化（\`role.evidence\` + \`plays_role\`）仅用于履约确认等时刻类凭证，禁止角色化 \`fulfillment_request\`。
- 区分申请金额、合同应付额与实际到账金额。仅在同一数据确实传递时引用具体来源属性；不同业务含义不可合并。直接取值绑定具体合同参数、前序凭证属性或领域属性；请求输入和结果事实只标在各自的产生者。派生规则用已建模输入和可验证的 CEL；工作日历等依赖尚未建模时，保留原始含义，不换算成自然日或捏造表达式。
- 写规则时，bindings 声明 CEL 读取的输入。derivation 只写 target。其余规则用 trigger.subjectRef 指明触发凭证：precondition、eligibility 在 before_emit 检查，invariant 在 on_emit 检查。completion 和凭确认判定的 breach 用 on_emit，subjectRef 指向确认，requestRef 指向被判定的履约请求。超时 breach 用 on_deadline，subjectRef 指向请求。仅确认判定填写 requestRef。
- ${RULE_COUNTEREXAMPLE_INSTRUCTIONS}
- 用 batch_add_evidence_stubs 的 fulfillmentPairs 一次新建请求、确认与引用。复用已有事实凭证时用 split_evidence_to_pair。确认引用本合同的请求，请求直接引用根合同。已有请求可以通过 promote_evidence_to_confirmation 关联新增确认。只有确有另一项补偿责任时，才建新的补偿履约项，不能把重试、终止、没有额外动作或转人工统称为赔付。
- 故事步骤依次记录发起角色、业务动作、工作凭证、承接角色与业务时点。引用用本故事的步骤 ID 或祖先故事的 storyId#stepId。分支用 forkedFrom 指明分叉点，只填写分叉后的步骤。
- ${STORY_NARRATION_INSTRUCTIONS}
- 模型结构合法即可保存。交付、API 兼容性和真实 HTTP 验收各自检查所需范围，不能由保存成功、业务假设或规则试算代替。`;
