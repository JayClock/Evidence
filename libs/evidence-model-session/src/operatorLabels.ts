type ModelOperatorName = keyof typeof labels;
const labels = Object.freeze({
  grow_domain: '领域生长',
  grow_contract: '合同生长',
  grow_fulfillment: '履约生长',
  trace_evidence: '凭证追溯',
  upsert_entities: '保存业务对象',
  upsert_relationships: '保存业务关系',
  delete_relationships: '删除关系',
  upsert_stories: '保存故事演练',
  delete_stories: '删除故事与旅程',
  mutate_rules: '保存或删除规则',
  update_model_manifest: '更新模型资料',
  rename_ubiquitous_term: '同步故事术语',
  rename_flow: '重命名故事或旅程',
  delete_entities: '删除对象',
  roleify_and_invert_dependency: '反转依赖并隔离变化点',
  record_assumptions: '登记业务假设',
  resolve_assumptions: '拍板业务假设',
  upsert_dispute_playbacks: '登记争议举证',
  review_dispute: '核对争议举证',
  spawn_variation_story: '新增第二例子',
});
export const MODEL_OPERATOR_NAMES: readonly ModelOperatorName[] = Object.freeze(
  Object.keys(labels) as ModelOperatorName[],
);
export const modelOperatorLabel = (operator: ModelOperatorName) =>
  labels[operator];
