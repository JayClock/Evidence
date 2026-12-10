import { createEvidenceStrategy } from './createEvidenceStrategy';

export const contractStrategy = createEvidenceStrategy('evidence.contract', {
  diagramType: 'Contract',
  momentLabel: '签署时刻',
  responsibilityBadge: false,
  partyBadge: false,
});
