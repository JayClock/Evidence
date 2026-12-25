import {
  MODEL_OPERATOR_NAMES,
  modelOperatorLabel,
  type ModelOperatorName,
} from '@evidence/model-session/view';
import { isRecord } from '@evidence/schema';

export type ToolCategory = 'read' | 'write' | 'check' | 'delivery';
type Args = Readonly<Record<string, unknown>>;
type ToolNarrative = {
  category: ToolCategory;
  title: string;
  running: string;
  done: string;
  summarize?: (args: Args, result: unknown) => string | undefined;
};

function field(value: unknown, key: string): unknown {
  return isRecord(value) ? value[key] : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function focusSummary(args: Args, result: unknown): string | undefined {
  if (field(result, 'reviewRequest')) return '桌面审阅请求';
  if (field(result, 'storyReviewFocus')) return '故事审阅批注';
  if (field(result, 'gapSlotFocus')) return '单据缺口上下文';
  const selection = field(result, 'selection');
  if (args.edgeRef || field(selection, 'kind') === 'relationship')
    return '选中关系';
  const nodes = args.nodeRefs ?? field(selection, 'nodeIds');
  return Array.isArray(nodes) && nodes.length
    ? `选中的 ${nodes.length} 个业务对象`
    : undefined;
}

function matchSummary(_args: Args, result: unknown): string | undefined {
  const matches = field(result, 'matches');
  if (!Array.isArray(matches)) return undefined;
  const patterns = field(result, 'patterns');
  if (!Array.isArray(patterns)) {
    return matches.length ? `命中 ${matches.length} 个范式` : '未命中标准范式';
  }
  const counts = [];
  if (matches.length) counts.push(`${matches.length} 个范式`);
  if (patterns.length) counts.push(`${patterns.length} 个履约模式`);
  return counts.length
    ? `命中 ${counts.join('、')}`
    : '未匹配到业务范式或履约模式';
}

function searchSummary(_args: Args, result: unknown): string | undefined {
  const matches = Array.isArray(result) ? result : field(result, 'items');
  if (Array.isArray(matches)) return `命中 ${matches.length} 项`;
  const total = field(result, 'total');
  return typeof total === 'number' ? `命中 ${total} 项` : undefined;
}

function firstItem(value: unknown, key: string): unknown {
  const items = field(value, key);
  return Array.isArray(items) && items.length === 1 ? items[0] : undefined;
}

function storyTitle(value: unknown) {
  return (
    text(field(field(firstItem(value, 'stories'), 'story'), 'title')) ??
    text(field(firstItem(value, 'journeys'), 'title')) ??
    text(field(field(value, 'story'), 'title')) ??
    text(field(field(value, 'journey'), 'title'))
  );
}

function storySummary(_args: Args, result: unknown): string | undefined {
  const title = storyTitle(result);
  return title ? `《${title}》` : undefined;
}

function stageGateSummary(_args: Args, result: unknown): string | undefined {
  const passed = field(result, 'passed');
  if (typeof passed !== 'boolean') return undefined;
  return passed ? '通过' : '暂未通过';
}

const read = (
  title: string,
  running: string,
  done = '已读取',
  summarize?: ToolNarrative['summarize'],
): ToolNarrative => ({ category: 'read', title, running, done, summarize });

const delivery = (
  title: string,
  running: string,
  done: string,
  summarize?: ToolNarrative['summarize'],
): ToolNarrative => ({ category: 'delivery', title, running, done, summarize });

const narratives = {
  get_app_state: read('核对工作区状态', '正在核对工作区状态…', '已就绪'),
  get_modeling_bootstrap_context: read(
    '读取建模起点',
    '正在读取画布、现有模型与匹配建议…',
    '已读取',
    matchSummary,
  ),
  get_focus_context: read(
    '查阅建模焦点',
    '正在查阅选区、单据缺口或故事批注…',
    '已读取',
    focusSummary,
  ),
  get_domain_model: read('通读业务模型', '正在通读当前业务模型…'),
  get_model_history: read('回看建模变更记录', '正在回看本轮建模记录…'),
  get_model_operation: read('核对中断的模型写入', '正在核对模型写入证据…'),
  get_canvas_screenshot: read(
    '查看画布布局',
    '正在查看当前画布排版…',
    '已截取视图',
  ),
  match_business_archetype: read(
    '匹配业务范式与履约模式',
    '正在匹配业务范式与履约模式…',
    '已匹配',
    matchSummary,
  ),
  inspect_context_map: read('梳理业务上下文关系', '正在梳理业务上下文地图…'),
  inspect_fulfillment_request: read(
    '核对履约与违约约定',
    '正在核对履约请求与处置约定…',
    '已读取',
    (_args, result) => text(field(result, 'label')),
  ),
  search_model_entities: read(
    '检索业务概念',
    '正在检索相关业务概念…',
    '已查询',
    searchSummary,
  ),
  search_model_flows: read(
    '检索故事与旅程',
    '正在检索故事与旅程…',
    '已查询',
    (_args, result) => {
      const status = field(result, 'status');
      if (status === 'ambiguous') return '存在同名候选，需确认';
      if (status === 'suggestions') return '找到相近候选，需确认';
      return searchSummary(_args, result);
    },
  ),
  get_aggregate_tree: read('查看领域聚合结构', '正在查看领域聚合结构…'),
  list_domain_stories: read(
    '查阅领域生命周期',
    '正在查阅领域生命周期…',
    '已查阅',
  ),
  inspect_story: read(
    '查阅领域故事',
    '正在查阅领域故事…',
    '已读取',
    storySummary,
  ),
  evaluate_rule_or_scenario: {
    category: 'check',
    title: '推演业务场景',
    running: '正在推演业务场景与规则…',
    done: '推演完成',
    summarize: (args) => (args.mode === 'rule' ? '规则试算' : undefined),
  },
  scan_model_health: {
    category: 'check',
    title: '业务口径体检',
    running: '正在排查权责与口径缺口…',
    done: '未发现缺口',
  },
  preflight_model_operator: {
    category: 'check',
    title: '预检批量模型变更',
    running: '正在预检拟议变更…',
    done: '预检完成，未保存',
  },
  run_sensors: {
    category: 'check',
    title: '业务一致性检查',
    running: '正在检查业务口径与一致性…',
    done: '通过',
  },
  get_api_diff: delivery('比对接口契约增量', '正在比对接口契约变化…', '已比对'),
  get_api_topology: delivery(
    '梳理接口交付拓扑',
    '正在梳理接口交付拓扑…',
    '已读取',
  ),
  get_api_network_next_hops: delivery(
    '查询角色业务入口',
    '正在查询角色业务入口…',
    '已查询',
  ),
  preview_flow_rename: read(
    '预览故事或旅程重命名',
    '正在核对重命名影响…',
    '已预览',
  ),
  preview_openapi_contract: delivery(
    '预览 OpenAPI 契约',
    '正在生成 OpenAPI 契约预览…',
    '已生成',
  ),
  run_stage_gate: delivery(
    '核验接口交付门禁',
    '正在核验接口交付条件…',
    '已核验',
    stageGateSummary,
  ),
} satisfies Record<string, ToolNarrative>;

const mutationLabels: Partial<Record<ModelOperatorName, string>> = {
  grow_domain: '领域生长',
  grow_contract: '合同生长',
  grow_fulfillment: '履约生长',
  trace_evidence: '凭证追溯',
  upsert_entities: '保存业务对象',
  delete_entities: '移除业务对象',
  upsert_relationships: '保存业务关系',
  delete_relationships: '移除业务关系',
  upsert_stories: '保存故事演练',
  delete_stories: '移除故事演练',
  mutate_rules: '更新业务规则',
};

const writeNarratives = MODEL_OPERATOR_NAMES.map(
  (id): [string, ToolNarrative] => {
    const title = mutationLabels[id] ?? modelOperatorLabel(id);
    return [
      id,
      { category: 'write', title, running: `正在${title}…`, done: '已完成' },
    ];
  },
);
const toolNarratives = new Map<string, ToolNarrative>([
  ...Object.entries(narratives),
  ...writeNarratives,
]);
const knownToolTokens = [...toolNarratives.keys()]
  .sort((left, right) => right.length - left.length)
  .map(
    (id) =>
      [id, new RegExp(`(?:^|[^a-zA-Z0-9_])${id}(?:$|[^a-zA-Z0-9_])`)] as const,
  );

export function isEvidenceToolName(name: string) {
  return toolNarratives.has(name);
}

export function normalizeEvidenceToolName(rawName: string): string {
  const trimmed = rawName.trim();
  if (isEvidenceToolName(trimmed)) return trimmed;
  const name = trimmed
    .replace(/^(?:(?:Tool\s*[:：]|Call\b\s*[:：]?)\s*)+/i, '')
    .replace(/^(?:mcp__evidence[-_]mcp__|evidence[-_]mcp[/:：])\s*/i, '')
    .trim();
  if (isEvidenceToolName(name)) return name;
  return knownToolTokens.find(([, token]) => token.test(name))?.[0] ?? name;
}

const externalNarrative = read('处理业务请求', '正在处理业务请求…', '已完成');

export function evidenceToolNarrative(toolName: string): ToolNarrative {
  return toolNarratives.get(toolName) ?? externalNarrative;
}

export function mutationTitle(
  title: string,
  args: Args,
  result: unknown,
  changes: readonly Args[],
): string {
  const story = storyTitle(args) ?? storyTitle(result);
  if (story) return `${title}《${story}》`;
  const target =
    text(field(firstItem(args, 'entities'), 'label')) ??
    text(field(firstItem(args, 'relationships'), 'label')) ??
    text(field(firstItem(args, 'contracts'), 'label')) ??
    text(field(args.context, 'label')) ??
    text(args.title) ??
    text(args.contractLabel) ??
    text(args.label) ??
    text(field(result, 'title')) ??
    text(field(result, 'contractLabel')) ??
    text(field(result, 'label')) ??
    (changes.length === 1 && changes[0].change === 'modified'
      ? text(changes[0].label)
      : undefined);
  return target ? `${title}「${target}」` : title;
}
