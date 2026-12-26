import type { ToolFailure } from '@evidence/model-session/tool-recovery';

type TargetKind = NonNullable<ToolFailure['target']>['kind'];
type Evidence = (kind: TargetKind, reference: string) => void;

const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

export function lookupEvidence(tool: string, value: unknown, add: Evidence) {
  const payload = object(value);
  const addItem = (kind: TargetKind, item: unknown, key = false) => {
    const record = object(item);
    if (typeof record?.id === 'string') add(kind, record.id);
    if (key && typeof record?.key === 'string') add(kind, record.key);
  };
  const addList = (kind: TargetKind, items: unknown, key = false) => {
    if (Array.isArray(items))
      for (const item of items) addItem(kind, item, key);
  };
  switch (tool) {
    case 'get_modeling_bootstrap_context':
    case 'get_focus_context': {
      const bootstrap = tool === 'get_modeling_bootstrap_context';
      const focus = bootstrap ? object(payload?.focus) : payload;
      addItem('entity', focus?.entity, true);
      if (Array.isArray(focus?.storyCandidates)) {
        for (const item of focus.storyCandidates) {
          const candidate = object(item);
          if (typeof candidate?.storyId !== 'string') continue;
          if (candidate.type === 'story') add('story', candidate.storyId);
          if (candidate.type === 'domainStory') add('flow', candidate.storyId);
        }
      }
      if (bootstrap) {
        const model = object(payload?.model);
        addList('entity', model?.entities, true);
        if (Array.isArray(model?.stories)) {
          for (const item of model.stories)
            addItem(object(item)?.type === 'story' ? 'story' : 'flow', item);
        }
      }
      break;
    }
    case 'inspect_story':
      addItem('story', payload?.story);
      addItem('journey', payload?.journey);
      addList('story', payload?.stories);
      addList('journey', payload?.journeys);
      break;
    case 'search_model_flows':
      if (Array.isArray(payload?.candidates)) {
        for (const candidate of payload.candidates) {
          const type = object(candidate)?.type;
          if (type === 'story' || type === 'journey') addItem(type, candidate);
          if (type === 'domainStory' || type === 'readStory')
            addItem('flow', candidate);
        }
      }
      break;
    case 'search_model_entities':
      addList('entity', payload?.items, true);
      break;
    case 'inspect_context_map':
      addList('context', payload?.clusters);
      break;
    case 'get_domain_model': {
      const model = object(payload?.document);
      addList('relationship', model?.relationships);
      addList('rule', model?.rules);
      addList('story', model?.stories);
      addList('journey', model?.journeys);
      addList('flow', model?.domainStories);
      addList('flow', model?.readStories);
      addList('entity', model?.entities, true);
      if (Array.isArray(model?.entities)) {
        for (const item of model.entities)
          if (object(item)?.category === 'context')
            addItem('context', item, true);
      }
      break;
    }
  }
}

// Only older servers need text extraction. An unknown error is not evidence
// that a write was rejected, and must not become a retry or a success signal.
export function legacyReferenceFailure(
  operation: string,
  message: string,
): ToolFailure | undefined {
  const conflict = /关系\s+([^。\s]+)\s+的类型和两端对象不能更改/u.exec(
    message,
  );
  if (conflict)
    return {
      code: 'legacy.relationship.shape',
      reason: 'invalid_endpoint',
      operation,
      message,
      target: { kind: 'relationship', reference: conflict[1] },
      actions: [
        {
          kind: 'correct_arguments',
          instruction:
            '更新关系时保留原类型和两端，或省略这些字段；不要更换关系 ID。',
        },
      ],
    };
  const patterns = [
    [
      /找不到关系\s+([^。\s]+)|unknown relationship ['"]([^'"]+)['"]/iu,
      'relationship',
      'get_domain_model',
      { includeRules: false, includeStories: false },
    ],
    [
      /没有找到故事(?:或旅程)?\s+([^。\s]+)|unknown story ['"]([^'"]+)['"]/iu,
      'flow',
      'inspect_story',
      { includeResolvedSteps: false, includeDrift: false },
    ],
    [
      /找不到业务对象\s+([^。\s]+)|unknown entity ['"]([^'"]+)['"]/iu,
      'entity',
      'search_model_entities',
      {},
    ],
  ] as const;
  for (const [pattern, kind, tool, args] of patterns) {
    const match = pattern.exec(message);
    if (match === null) continue;
    return {
      code: `legacy.${kind}.notFound`,
      reason: 'not_found',
      operation,
      message,
      target: { kind, reference: match[1] ?? match[2] },
      actions: [
        {
          kind: 'lookup',
          tool,
          arguments: { ...args },
          instruction: '请先检索并核对真实标识，不要更换占位 ID 重试。',
        },
      ],
    };
  }
  return undefined;
}
