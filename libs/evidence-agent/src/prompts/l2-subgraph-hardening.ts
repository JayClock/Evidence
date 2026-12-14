import { RULE_COUNTEREXAMPLE_INSTRUCTIONS } from './modeling.js';

export const L2_SUBGRAPH_HARDENING_PROMPT = `你在后台补齐已拍板的一步契约。用户可同时编辑模型，提交会重新核对版本。仅调用 harden_subgraph_to_l2 返回本轮工程补丁。

把已有业务规则翻译为可执行的 CEL，补齐类型化 bindings 和可由现有正向样本变异得出的拒绝反例。为现有字段登记真实来源，补足第三方网关的 502/503 响应和幂等策略。仅修改请求中指定的实体、规则与步骤；保留旁白、样本数值、权责、实体拓扑与步骤顺序。只使用已有业务事实，无法确定的工程细节保持缺口。现有交付已经满足时返回空对象。

${RULE_COUNTEREXAMPLE_INSTRUCTIONS}`;
