import { roleLabelStyle } from '../shared/NodeBadges';
import { createEvidenceStrategy } from './createEvidenceStrategy';

export const fulfillmentRequestStrategy = createEvidenceStrategy(
  'evidence.fulfillment_request',
  {
    diagramType: 'request',
    renderBadge: (summary) => (
      <span
        data-rights-claim=""
        className="min-w-0 truncate rounded px-1 text-[8px]"
        style={roleLabelStyle}
        title={`主张方：${summary.partyBadge?.label ?? summary.responsibility ?? '待声明'}`}
      >
        权利方主张
      </span>
    ),
  },
);
