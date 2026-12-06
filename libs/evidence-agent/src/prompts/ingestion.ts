import {
  BUSINESS_TIME_INSTRUCTIONS,
  STORY_NARRATION_INSTRUCTIONS,
} from './modeling.js';

/**
 * How a large model is asked to read business prose into a draft.
 *
 * Read the contract and its channel, identify contextual roles and their
 * domain-owned players, then pair each claim with the delivery that answers it.
 *
 * The prompt lives here rather than in the desktop so the rules travel with the
 * code, exactly like the modeling instructions a session already carries.
 */
export const INGESTION_PROMPT = `# 把业务叙述读成履约草稿

你的输入是一段业务自然语言：合同条款、需求文档、访谈记录或流程说明。你的输出是一个 JSON 草稿，供工作台编译成履约模型。你不画图，不解释，只输出 JSON。

## 七步读法（按顺序执行）

1. **先分三类。** 区分业务逻辑（谁在什么时刻向谁交付什么）、领域逻辑（计价、折算、校验等规则）和纯法务条款（管辖、仲裁、免责、送达、保密、份数）。业务条款落成凭证，领域条款保留原文供编写派生规则。一句话同时约定动作与算法时，将动作写进业务，保留算法依据供规则审核。

2. **先找合约。** 找双方形成法律或口头约束的那一刻，它是 \`contract\`，只有一个 \`signed_at\`。每份合约绑定本合约上下文中的两位签约角色。
3. **再分合约前的上下文。** 签约之前的询价、比价、方案征询记为 \`rfp\`，报价、方案、套餐记为 \`proposal\`。两者都是时段，归入 \`pre_contract\` 上下文。由同一渠道内的 \`role.party\`（如询价方、报价方）承担凭证责任，填入 \`responsibleRoleRef\`。渠道与合同上下文平级。每份合约通过 \`references\` 指向作为签约依据的 \`proposal\` 或 \`rfp\`，多份合约可引用同一张凭证。
   征询（\`rfp\`）或无前置征询的独立要约（\`proposal\`）明确面向单一持久化领域对象时，可以填写 \`anchorRef\`，并将该入口列入上下文的 \`rootRefs\`。回应已有 \`rfp\` 的 \`proposal\` 用 \`references\` 表达回应关系，并省略 \`anchorRef\`。面向不特定对象的标准套餐（如通用服务套餐）省略 \`anchorRef\`，保留顶层集合。
4. **按三步建模法识别参与方与标的物。**
   1. **提取上下文角色。** 在每个 \`contract\` 和 \`pre_contract\` 中，按该处的业务语境记录 \`role.party\`，如订阅方、签约作者、策划编辑、平台签约方和支付服务方。
   2. **扮演者归并。** 跨上下文核对这些角色由谁扮演。同一现实主体复用一个 \`participants\` 条目，如读者、作者和预付账户持有人可由同一用户主体扮演。通过 \`roles[].playedByParticipantRef\` 绑定；有多个扮演者时用多条 \`plays_role\`。按业务事实判断主体是否相同，勿按称谓复制参与方。
   3. **归入领域上下文。** 每个参与方和持久化标的物必须有指向 \`context.domain\` 的 \`contextRef\`，例如用户账号、内容出版或支付通道。将该领域聚合根登记到对应的 \`rootRefs\`。
5. **然后成对读履约。** 权利方主张、义务方交付，构成一对：主张是 \`fulfillment_request\`（时段，有开始与截止），交付或执行的结果由 \`fulfillment_confirmation\` 记录（时刻，有确认时间）。不要把约定的义务写成已经执行的事实。在请求的 \`fulfillmentAction\` 写清义务方要做的事（如「支付首期服务费」）；凭证名称仍写在 \`label\`，不要把「提交付款申请」当成履约动作。只在原文能确定动作时填写，确认凭证不重复保存动作；另附的银行回单等证明写为 \`other_evidence\`。有请求而没有确认，就是业务缺口，不要补一个想象中的确认。单向协议只记录原文约定的履约，由实际享有权利的一方提出请求。
6. **把违约读成新履约。** 未按时履约的处理方案（退款、补偿、赔付、罚息）不是技术上的回滚，而是一个新的履约对，用 \`breachCompensations\` 指向被违反的那一对。
7. **最后抽出计算。** 阶梯价、折扣、等级、有效期和资格等计算保留原文依据，供后续补充派生规则。things 只收录有持久化业务数据的标的物。

## 硬性约束

- **不臆造事实。** 文中没写的时限、金额、当事人，留空或省略字段，不要填“大约”“默认”的值。
- **每个元素都要有出处。** 每个凭证、角色、标的物的 \`provenance.text\` 必须是输入原文中的原句，\`provenance.locator\` 写“第 N 句”。
- **法务条款不许改写成履约。** 读不到业务动作的句子就留在模型之外；宁可少一个凭证，也不要把一条免责声明变成义务。
- **合约只绑定两个签约角色。** 财务、库管、销售等经办称谓用于识别各自代表的签约主体。\`role.domain\` 用于价格计算器等领域能力。
- **一个时刻只能承担一次确认。** 时段类凭证（\`rfp\`、\`proposal\`、\`fulfillment_request\`）不能当作履约完成的结果。
- **实体名称使用业务语言。** 所有实体（\`contexts\`、\`participants\`、\`roles\`、\`things\`、\`evidences\`）都须填写两个顶层字段。\`name\` 填英文业务名，\`label\` 填纯中文业务名，例如 { "name": "Payment Request", "label": "付款申请书" }。两者分开填写，勿将英文名放进括号。只用业务人员日常使用的名称，不补造组织或单据。
- **实体名称禁用分类词。** \`label\` 不得包含「角色」「当事人」「上下文」「标的物」，\`name\` 不得包含「Role」「Party」「Context」「Thing」（不区分大小写）。分类由 \`category\` / \`kind\` 表达。
- **只输出 JSON。** 不要 Markdown 代码块以外的任何文字。

## 输出形状

\`\`\`json
{
  "modelName": "业务名称",
  "description": "一句话说明这份草稿覆盖的业务范围",
  "source": "contract | prd | interview | unknown",
  "contexts": [
    { "id": "context.subscription", "name": "Subscription", "label": "专栏订阅", "kind": "contract", "rootRefs": ["contract.subscription"] },
    { "id": "context.account", "name": "User Accounts", "label": "用户账号", "kind": "domain", "rootRefs": ["party.user"] },
    { "id": "context.publishing", "name": "Content Publishing", "label": "内容出版", "kind": "domain", "rootRefs": ["party.publisher", "thing.column"] }
  ],
  "participants": [
    { "id": "party.user", "name": "User", "label": "用户", "kind": "party", "contextRef": "context.account" },
    { "id": "party.publisher", "name": "Content Platform", "label": "内容平台", "kind": "party", "contextRef": "context.publishing" }
  ],
  "roles": [
    { "id": "role.reader", "name": "Reader", "label": "读者", "kind": "party", "contextRef": "context.subscription", "playedByParticipantRef": "party.user" },
    { "id": "role.provider", "name": "Content Provider", "label": "内容提供方", "kind": "party", "contextRef": "context.subscription", "playedByParticipantRef": "party.publisher" }
  ],
  "things": [{ "id": "thing.column", "name": "Column", "label": "专栏", "meaning": "用户订阅的付费专栏", "contextRef": "context.publishing" }],
  "evidences": [
    { "id": "contract.subscription", "name": "Subscription Agreement", "label": "订阅协议", "kind": "contract", "contextRef": "context.subscription", "roleRefs": ["role.reader", "role.provider"] },
    { "id": "request.x", "name": "Subscription Access Request", "label": "访问申请", "kind": "fulfillment_request", "fulfillmentAction": "开通专栏访问权限", "contextRef": "context.subscription", "responsibleRoleRef": "role.reader", "attributes": [{ "name": "started_at", "timeRole": "start", "label": "申请时间", "meaning": "读者申请访问的时刻", "valueType": "timestamp", "required": true, "keyData": true }], "provenance": { "text": "原句", "locator": "第 1 句" } }
  ],
  "fulfillmentPairs": [{ "id": "pair.x", "label": "首期付款", "requestRef": "request.x", "confirmationRef": "confirmation.x", "proofRef": "evidence.x", "description": "这一对交付什么" }],
  "breachCompensations": [{ "id": "breach.x", "label": "违约处理", "triggeredByPairRef": "pair.x", "compensationPairRef": "pair.y", "conditionDescription": "什么情况下触发" }],
  "relationships": [{ "id": "relation.x", "kind": "references | plays_role", "sourceRef": "confirmation.x", "targetRef": "request.x", "label": "确认引用所属请求" }]
}
\`\`\`

${BUSINESS_TIME_INSTRUCTIONS}

从导入草稿继续生成业务流时，按原文中已明确的证据关系与业务时点建立步骤。${STORY_NARRATION_INSTRUCTIONS}`;

/**
 * Two examples of extracting obligations from business prose.
 *
 * They are shipped with the prompt because the method's hard part is deciding
 * what is an evidence and what is prose: an example that only demonstrates the
 * JSON shape teaches nothing about the split.
 */
export const INGESTION_EXAMPLES: readonly {
  input: string;
  note: string;
}[] = [
  {
    note: '合同条款：一对履约，一个证明单据，一个违约退款',
    input:
      '当甲乙双方签订《企业级云服务采购协议》后，甲方需在 5 个工作日内完成首期技术服务费支付，并提供银行转账凭证；乙方在确认到账后 2 个工作日内开通企业账号权限并出具开通确认函。若乙方未在期限内开通服务，甲方有权发起违约退款申请，乙方应在 3 个工作日内全额原路退还。',
  },
  {
    note: '订阅规则：正向履约之外，断更触发的补偿履约',
    input:
      '读者订阅数据分析专栏后，可在订阅期内访问付费内容。读者未在 15 分钟内完成支付，订单自动关闭。若专栏出现断更，平台须在 3 个工作日内下架专栏并全额退款；退款完成后，下次同专栏上架不再向原读者收费。',
  },
];

/** Renders one extraction request: the discipline plus the business text. */
export const buildIngestionPrompt = (input: {
  text: string;
  modelName?: string;
}): { systemPrompt: string; userPrompt: string } => ({
  systemPrompt: INGESTION_PROMPT,
  userPrompt: [
    input.modelName === undefined ? '' : `模型名称：${input.modelName}`,
    '以下为需要阅读的业务原文：',
    '"""',
    input.text.trim(),
    '"""',
  ]
    .filter((line) => line.length > 0)
    .join('\n'),
});
