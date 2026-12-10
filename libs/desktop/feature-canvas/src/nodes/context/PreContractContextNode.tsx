import type { ContextNodeData } from '../../useReactFlowAdapter';
import { createContextStrategy, contextPaper } from './createContextStrategy';

function NegotiationCount({ data }: { data: ContextNodeData }) {
  return data.negotiationCount ? (
    <span>{data.negotiationCount} 类协商凭证</span>
  ) : null;
}

export const preContractContextStrategy = createContextStrategy(
  'context.pre_contract',
  contextPaper,
  NegotiationCount,
);
