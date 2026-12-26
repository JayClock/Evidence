import {
  equalJsonData,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';

const flowCollections = {
  journey: 'journeys',
  story: 'stories',
  domain_story: 'domainStories',
  read_story: 'readStories',
} as const;
type FlowType = keyof typeof flowCollections;
type FlowCollection = (typeof flowCollections)[FlowType];
type Flow = NonNullable<DomainModelDocument[FlowCollection]>[number];
const flowNames: Record<FlowType, string> = {
  journey: '旅程',
  story: '履约故事',
  domain_story: '领域故事',
  read_story: '查阅故事',
};

const fields = {
  description: '说明|描述|简介|description|summary',
  title: '标题|title',
  tags: '标签|tags?',
} as const;
type Field = keyof typeof fields;
const fieldNames = Object.values(fields).join('|');
const types = [
  ['domain_story', '领域故事|领域剧情|domain stor(?:y|ies)'],
  ['read_story', '查阅故事|查询故事|查阅记录|read stor(?:y|ies)'],
  [
    'story',
    '履约故事|业务故事|履约分支|分支故事|fulfillment stor(?:y|ies)|branch',
  ],
  ['journey', '旅程|journeys?'],
  ['any', '故事|stor(?:y|ies)'],
] as const;
const typeNames = types.map(([, names]) => names).join('|');
const words = (names: string, flags = 'iu') =>
  new RegExp(`(?<![a-z0-9_-])(?:${names})(?![a-z0-9_-])`, flags);
const flowWords = words(typeNames, 'giu');
const fieldWords = words(fieldNames);
const editWords =
  '只改|修改|改一下|修订|更新|编辑|调整|设置|设为|补充|追加|添加|增加|加上|加个|加一|补上|补个|补一|写入|写成|改成|改为|换成|替换|删除|移除|清空|edit|modify|change|update|amend|set|append|add|replace|remove|delete|clear|revise';
const write = words(
  `${editWords}|创建|新增|建模|起草|建立|配置|保存|记录|确认|重命名|改名|create|draft|build|model|record|save|configure|implement|rename`,
);
const edit = words(editWords);
const explicitlyReadOnly = words(
  '只读|仅查询|只查询|只看|不要修改|不修改任何|不要写入|不写入|不提交|read[ -]only|do not (?:write|edit|modify|change|save)|without (?:writing|editing|modifying|changing|saving)|no changes',
);
const inquiry = new RegExp(
  '^(?:请\\s*|please\\s+)?(?:请问|能否解释|能帮我看看|查看|查询|看看|查找|列出|对比|解释|说明一下|分析|核对|检查|告诉我|展示|读一下|what\\b|why\\b|how\\b|which\\b|can you (?:show|explain|tell|check)\\b|show\\b|list\\b|read\\b|inspect\\b|explain\\b|compare\\b|check\\b)',
  'iu',
);
const quoted =
  /《([^》]+)》|「([^」]+)」|『([^』]+)』|“([^”]+)”|‘([^’]+)’|"([^"\n]+)"|(?<![\p{L}\p{N}])'([^'\n]+)'|`([^`\n]+)`/gu;
const normalize = (value: string) =>
  value.trim().normalize('NFKC').toLowerCase();

const guidanceConfirmation = '确认并更新：\n';
const guidanceImpact = '\n影响范围：';
const refusal =
  /(?:^|[，,；;。！？!?\n])\s*(?:请\s*)?(?:我们?\s*)?(?:暂时|本轮|这次|先|暂)?\s*(?:(?:别|勿|不要|不用|不必|不需要|不想|不|暂缓)\s*(?:再|先|做|进行)?\s*(?:写|改|动|调整|更新|提交|保存|执行|删除|新增|添加|起草|建模)|不同意|不接受|不确认|不批准|(?:拒绝|取消|撤回)(?:[这上该本](?:个|次|项|轮)?(?:变化|变更|更新|建议|方案|修改|操作)|写入|修改|变更|更新|提交|[。.!！]?$)|保持原样|维持现状|算了|leave (?:it|everything) (?:unchanged|as is)|(?:do not|don't|no need to)\s+(?:write|change|edit|update|modify|save|delete|apply))/iu;
const hypothetical =
  /(?:^|[。！？!?\n])\s*(?:请\s*|let's\s+)?(?:假如|假设|假若|要是|倘若|假定|设想|比如|举例|what if\b|assume\b|suppose\b|imagine\b|hypothetically\b)/iu;
const conditional = /(?:^|[。！？!?\n])\s*(?:如果|if\b)[^。！？!?\n]*/giu;
const statedConsequence =
  /[，,][^，,；;]*(?:必须|不得|一律|应当|自动|\b(?:must|shall|automatically)\b)/iu;
const question =
  /[?？]|(?:^|[，,；;。\n])\s*(?:请\s*)?(?:能否|可否|能不能|可不可以|是否|为什么|怎么|如何|多少|几天|could you (?:explain|show|tell)\b|should (?:i|we|you)\b|(?:is|are|was|were|does|do|did)\b)|(?:会怎样|会怎么样|会如何|吗|呢)\s*[。.!！]?$/iu;
const bareAgreement =
  /^(?:(?:好(?:的|啊)?|对(?:的)?|是的|yes|ok(?:ay)?)[，,]\s*)?(?:好|好的|好啊|对|对的|是的|可以|行|没问题|就这样|照办|照做|同意|确认|确认修改|确认更新|确认并更新|(?:确认|同意|接受|采纳)(?:这[个项]|该|上一条|刚才的)?(?:建议|方案)|(?:就)?(?:按|照)(?:(?:这[个样]|它|你说的)|(?:(?:刚才的|上面的?|上一条|这[个项]|该|这个)?(?:建议|方案|约定)))(?:来|做|改|更新|执行|写入|起草)?|(?:更新|写入|执行|保存|修改)吧|yes|ok(?:ay)?|agreed|approved|i agree|sounds good|go ahead)[。.!！\s]*$/iu;
const destructiveEdit = words(
  '删除|移除|清空|清除|清掉|重置|覆盖|废弃|(?<!自动)作废|重建|重写|推倒重来|delete|remove|erase|purge|wipe|reset|overwrite|rebuild|drop',
);
const bulkWords =
  '批量|整批|全量|全局|整体|全部|所有|整个|同时|统一|一并|分别|逐一|every|all|bulk|globally|entire';
const bulkEdit = (() => {
  const quantifier = words(bulkWords).source;
  // A Chinese verb may touch a numeric value, e.g. 改成24小时.
  const action = `(?:${editWords}|创建|新增|建立|重命名|改名|create|build|rename)`;
  const clause = '[^，,；;。！？!?\\n]{0,16}';
  return new RegExp(
    `${quantifier}${clause}${action}|${action}${clause}${quantifier}`,
    'iu',
  );
})();

export type GuidedWriteAuthorization =
  | { kind: 'draft' }
  | { kind: 'confirmed'; changes: string };

export function confirmsRuleChange(changes: string, rule: RuleAST) {
  const names = [rule.id, rule.label].map((name) =>
    normalize(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  const reference = new RegExp(
    `(?<![a-z0-9_.-])(?:${names.join('|')})(?![a-z0-9_.-])`,
    'iu',
  );
  for (const clause of changes.split(/[，,；;。！？!?\n]/u)) {
    if (
      /^\s*(?:保留|参考|参照|依据|基于|根据|keep\b|based on\b)/iu.test(clause)
    )
      continue;
    const unquoted = hideQuotes(clause);
    if (!write.test(unquoted) && !destructiveEdit.test(unquoted)) continue;
    const value =
      /写成|改为|改成|换成|设为|设置为|替换为|\s+(?:to|with)\s+/iu.exec(
        unquoted,
      );
    const target = normalize(clause.slice(0, value?.index ?? clause.length));
    if (reference.test(target)) return true;
  }
  return false;
}

export type TurnWriteScope = {
  readonly revision: number;
  readonly remove?: boolean;
  readonly targets: readonly {
    readonly type: FlowType;
    readonly id: string;
    readonly fields: ReadonlySet<Field>;
  }[];
};

type Snapshot = {
  readonly document: DomainModelDocument;
  readonly revision: number;
};

export class WriteScopeUnresolvedError extends Error {
  readonly code = 'WRITE_SCOPE_UNRESOLVED';
}

function exactFlows(
  document: DomainModelDocument | undefined,
  name: string,
  type?: FlowType,
): Flow[] {
  const key = normalize(name);
  const matches: Flow[] = [];
  if (document && key) {
    for (const [kind, collection] of Object.entries(flowCollections)) {
      if (type && kind !== type) continue;
      for (const item of document[collection] ?? []) {
        if (normalize(item.title) === key || normalize(item.id) === key)
          matches.push(item);
      }
    }
  }
  return matches;
}

function hideQuotes(text: string) {
  return text.replace(quoted, (value) => ' '.repeat(value.length));
}

function isReadOnlyInstruction(text: string) {
  if (
    !text ||
    explicitlyReadOnly.test(text) ||
    inquiry.test(text) ||
    refusal.test(text) ||
    hypothetical.test(text) ||
    question.test(text) ||
    bareAgreement.test(text)
  )
    return true;
  for (const [clause] of text.matchAll(conditional)) {
    if (!statedConsequence.test(clause)) return true;
  }
  return false;
}

export function prepareGuidedWrite(text: string, phase: 'write' | 'handover') {
  const input = text.trim();
  const confirmed = input.startsWith('确认并更新');
  let changes = input;
  if (confirmed) {
    if (phase !== 'write' || !input.startsWith(guidanceConfirmation))
      return undefined;
    // The first delimiter ends the authorization, regardless of impact content.
    const boundary = input.indexOf(guidanceImpact, guidanceConfirmation.length);
    if (boundary === -1) return undefined;
    changes = input.slice(guidanceConfirmation.length, boundary).trim();
    const impact = input.slice(boundary + guidanceImpact.length).trim();
    if (!impact || impact.length > 600 || changes.length > 8 * 300 + 7)
      return undefined;
  }
  const instruction = hideQuotes(changes).trim();
  if (
    isReadOnlyInstruction(instruction) ||
    (!confirmed &&
      (destructiveEdit.test(instruction) || bulkEdit.test(instruction)))
  )
    return undefined;
  return {
    changes,
    confirmed,
    prompt: confirmed ? guidanceConfirmation + changes : text,
  };
}

// Names may be quoted or typed inline. Only an exact name in the user's own
// instruction grants authority; query results and earlier turns never do.
function referenceIn(
  clause: string,
  document: DomainModelDocument | undefined,
) {
  const quotes = [...clause.matchAll(quoted)];
  const unquoted = hideQuotes(clause);
  const mentions = [...unquoted.matchAll(flowWords)];
  if (mentions.length > 1)
    throw new WriteScopeUnresolvedError(
      '同一句中提到了多个类型或对象。请分别写明要修改的目标及字段。',
    );
  const [type] = mentions;
  const typed = types.find(
    ([, names]) => type && words(names).test(type[0]),
  )?.[0];
  const kind = typed === 'any' ? undefined : typed;
  const firstQuote = quotes[0];
  if (!type && !firstQuote) {
    const action = edit.exec(unquoted);
    const field = fieldWords.exec(unquoted);
    if (!action || !field || action.index + action[0].length >= field.index)
      return undefined;
    const name = clause
      .slice(action.index + action[0].length, field.index)
      .trim()
      .replace(/^(?:把|将|给|对)\s*|(?:的|之)$/gu, '')
      .trim();
    if (!exactFlows(document, name).length) return undefined;
    return { kind, name, context: unquoted };
  }
  if (type) {
    const start = type.index + type[0].length;
    const suffix = clause.slice(start);
    const following = quotes.find(
      (part) => part.index >= start && !clause.slice(start, part.index).trim(),
    );
    const preceding = quotes.find(
      (part) =>
        part.index < type.index &&
        /^(?:\s|这个|这条|这篇|这则|这段)*$/u.test(
          clause.slice(part.index + part[0].length, type.index),
        ),
    );
    const quote = following ?? preceding;
    if (quote) {
      const before = Math.min(type.index, quote.index);
      const after = Math.max(start, quote.index + quote[0].length);
      return {
        kind,
        name: quote.slice(1).find(Boolean)!,
        context: unquoted.slice(0, before) + ' ' + unquoted.slice(after),
      };
    }
    const delim = new RegExp(
      `\\s*(?:(?:的|之)\\s*(?=${fieldNames})|(?=${fieldNames}|末尾|结尾)|(?=\\s+(?:to|with|${editWords})\\b))`,
      'iu',
    ).exec(suffix);
    const end = delim?.index ?? suffix.length;
    const name = suffix.slice(0, end).trim();
    if (!name) {
      const prefix = unquoted.slice(0, type.index);
      const action = edit.exec(prefix);
      const before = action ? action.index + action[0].length : 0;
      const precedingName = clause
        .slice(before, type.index)
        .trim()
        .replace(/^(?:(?:请)?(?:把|将|给|对)|仅在|在)\s*/u, '');
      if (exactFlows(document, precedingName, kind).length)
        return {
          kind,
          name: precedingName,
          context:
            unquoted.slice(0, before) + ' ' + unquoted.slice(start + end),
        };
    }
    return {
      kind,
      name,
      context:
        unquoted.slice(0, type.index) + ' ' + unquoted.slice(start + end),
    };
  }
  const quote = firstQuote!;
  return { kind, name: quote.slice(1).find(Boolean)!, context: unquoted };
}

function allowedFields(context: string): Field[] {
  // A field mentioned only in replacement text or in a negative clause is not
  // authorization. Unquoted replacement text starts after these value markers.
  const instruction = context.split(
    /[:：]|写成|改为|改成|换成|设为|设置为|替换为|加(?:上|一|个)|追加(?:一|这)|追加|末尾|结尾|(?:\s+)(?:to|with)(?:\s+)|(?:[不勿]|不要)(?:改|删除|新增|写)/iu,
    1,
  )[0];
  if (
    words(
      '步骤|第[一二三四五六七八九十0-9]+步|旁白|rules?|steps?|narration',
    ).test(instruction)
  )
    return [];
  return (Object.keys(fields) as Field[]).filter((field) =>
    words(fields[field]).test(instruction),
  );
}

const clauseBreak = new RegExp(
  `[，,；;。！？!?\\n]|(?:、|和|与|及|以及|并|and\\s+)\\s*(?=(?:同时\\s*|分别\\s*)?(?:(?:${editWords})\\s*)?(?:${typeNames}|[《「『“"\x60]))`,
  'giu',
);

export function resolveTurnWriteAccess(
  text: string,
  snapshot?: Snapshot,
  guidedWrite = false,
  confirmed = false,
):
  | { kind: 'read-only' }
  | { kind: 'write' }
  | { kind: 'scoped'; scope: TurnWriteScope } {
  const unquoted = hideQuotes(text).trim();
  if (
    isReadOnlyInstruction(unquoted) ||
    (!guidedWrite &&
      (!write.test(unquoted) || unquoted.startsWith('确认并更新')))
  )
    return { kind: 'read-only' };
  if (!edit.test(unquoted)) return { kind: 'write' };

  const clauses: { text: string; group: number }[] = [];
  // Punctuation starts a new clause. A conjunction can share a trailing field
  // across an enumeration (A 和 B 的说明), but never across separate clauses.
  let offset = 0;
  let group = 0;
  const boundaries = text.replace(
    quoted,
    (value) => '《' + ' '.repeat(value.length - 1),
  );
  for (const separator of boundaries.matchAll(clauseBreak)) {
    clauses.push({ text: text.slice(offset, separator.index), group });
    if (/^[，,；;。！？!?\n]/u.test(separator[0])) group++;
    offset = separator.index + separator[0].length;
  }
  clauses.push({ text: text.slice(offset), group });
  const parts = clauses.flatMap(({ text: clause, group }) => {
    if (
      /^\s*(?:其他|其余|剩余|except|do not|don't|不要|不改|别改|参考|参照|对照|根据|基于|based on|according to)/iu.test(
        clause,
      )
    )
      return [];
    const ref = referenceIn(clause, snapshot?.document);
    if (!ref) return [];
    const targets = exactFlows(snapshot?.document, ref.name, ref.kind);
    const allowed = allowedFields(ref.context);
    // A quote may be a value in a non-flow request, not a flow reference.
    if (!ref.kind && !targets.length && !allowed.length) return [];
    return [{ ref, targets, allowed, group }];
  });
  if (!parts.length) {
    if (
      (fieldWords.test(unquoted) ||
        [...unquoted.matchAll(flowWords)].length > 0) &&
      !words('模型|model|manifest').test(unquoted)
    )
      throw new WriteScopeUnresolvedError(
        '请明确要修改的故事或旅程类型、完整名称（或 ID）和字段，再重新提交。',
      );
    return { kind: 'write' };
  }

  // Only a confirmed, explicit deletion of the entire named flow can bypass
  // field selection. Deleting a description is still a metadata edit.
  const remove =
    confirmed &&
    parts.every(
      ({ ref, allowed }) =>
        !allowed.length &&
        /^(?:请)?(?:删除|移除|delete|remove)\s*$/iu.test(ref.context.trim()),
    );
  const targets = new Map<string, TurnWriteScope['targets'][number]>();
  for (const [
    index,
    { ref, targets: matches, allowed, group },
  ] of parts.entries()) {
    const label = `${ref.kind ? flowNames[ref.kind] : '故事或旅程'}${ref.name ? `《${ref.name}》` : ''}`;
    if (matches.length !== 1 || !snapshot) {
      const candidates = matches
        .map((item) => `${flowNames[item.type]}《${item.title}》（${item.id}）`)
        .join('、');
      throw new WriteScopeUnresolvedError(
        candidates
          ? `${label}有多个匹配：${candidates}。请确认目标类型和 ID 后重试。`
          : `找不到唯一的${label}。请确认目标类型和完整名称（或 ID）后重试。`,
      );
    }
    const [item] = matches;
    const trailing = allowed.length
      ? undefined
      : parts
          .slice(index + 1)
          .find((part) => part.group === group && part.allowed.length);
    const grant = trailing?.allowed ?? allowed;
    if (
      (!remove && !grant.length) ||
      (item.type === 'read_story' && grant.includes('tags'))
    )
      throw new WriteScopeUnresolvedError(
        `请明确要修改${label}的哪个字段（例如说明或标题），并重新提交。`,
      );
    const key = `${item.type}:${item.id}`;
    const previous = targets.get(key);
    targets.set(key, {
      type: item.type,
      id: item.id,
      fields: new Set([...(previous?.fields ?? []), ...grant]),
    });
  }
  return {
    kind: 'scoped',
    scope: {
      revision: snapshot!.revision,
      targets: [...targets.values()],
      remove,
    },
  };
}

export function validateTurnWriteScope(
  scope: TurnWriteScope,
  before: DomainModelDocument,
  after: DomainModelDocument,
) {
  if (scope.remove) {
    // The operator may recycle orphaned evidence and generated read views,
    // but it must not remove another authored story or journey implicitly.
    const allowed = new Set(scope.targets.map(({ id }) => id));
    for (const key of Object.values(flowCollections)) {
      for (const flow of before[key] ?? []) {
        if (
          'origin' in flow &&
          flow.origin === 'ai_derived' &&
          !allowed.has(flow.id)
        )
          continue;
        const removed = !after[key]?.some(({ id }) => id === flow.id);
        if (removed !== allowed.has(flow.id))
          return {
            code: 'WRITE_SCOPE_VIOLATION',
            error: `删除范围与已确认的故事或旅程不符，请重新核对「${flow.title}」。`,
          };
      }
    }
    return undefined;
  }
  const changed: string[] = [];
  const affected = new Set<string>();
  const approved = scope.targets
    .map(
      ({ type, id, fields }) =>
        `${flowNames[type]} ${id}.${[...fields].join('/')}`,
    )
    .join('、');
  const byCollection = new Map<
    FlowCollection,
    Map<string, ReadonlySet<Field>>
  >();
  for (const { type, id, fields } of scope.targets) {
    const collection = flowCollections[type];
    let items = byCollection.get(collection);
    if (!items) byCollection.set(collection, (items = new Map()));
    items.set(id, fields);
  }
  const collections = Object.values(flowCollections);
  for (const key of new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ] as (keyof DomainModelDocument)[])) {
    if (
      !collections.includes(key as FlowCollection) &&
      !equalJsonData(before[key], after[key])
    )
      changed.push(key);
  }
  for (const [kind, key] of Object.entries(flowCollections)) {
    const left = before[key];
    const right = after[key];
    if (left === right) continue;
    if (
      !left ||
      !right ||
      left.length !== right.length ||
      left.some(({ id }, index) => right[index].id !== id)
    ) {
      changed.push(`${key}（新增、移除或顺序变化）`);
      continue;
    }
    const items = byCollection.get(key);
    for (let index = 0; index < left.length; index++) {
      const prior = left[index];
      const next = right[index];
      if (equalJsonData(prior, next)) continue;
      const allowed = items?.get(prior.id);
      const label = `${flowNames[kind as FlowType]} ${prior.id}`;
      for (const field of new Set([
        ...Object.keys(prior),
        ...Object.keys(next),
      ])) {
        if (
          equalJsonData(prior[field as keyof Flow], next[field as keyof Flow])
        )
          continue;
        if (allowed?.has(field as Field)) affected.add(`${kind}:${prior.id}`);
        else changed.push(`${label}.${field}`);
      }
    }
  }
  if (changed.length || affected.size !== scope.targets.length)
    return {
      code: 'WRITE_SCOPE_VIOLATION',
      error: changed.length
        ? `本轮只允许修改 ${approved}；提交实际还改动了 ${changed.join('、')}。请重新读取指定对象，只提交已授权字段。`
        : `本次提交没有修改每个已授权目标（${approved}）。请核对当前值，一次提交本轮确认的变更。`,
    };
  return undefined;
}
