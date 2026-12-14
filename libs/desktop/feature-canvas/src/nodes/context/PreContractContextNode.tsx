import type { ContextNodeData } from '../../useReactFlowAdapter';
import { createContextStrategy, contextPaper } from './createContextStrategy';

import { FoldContextButton } from './ContractContextNode';

function ChannelHeader({ data }: { data: ContextNodeData }) {
  return (
    <>
      {!!data.negotiationCount && (
        <span>{data.negotiationCount} 类协商凭证</span>
      )}
      <FoldContextButton data={data} channel />
    </>
  );
}

export const preContractContextStrategy = createContextStrategy(
  'context.pre_contract',
  contextPaper,
  ChannelHeader,
);
