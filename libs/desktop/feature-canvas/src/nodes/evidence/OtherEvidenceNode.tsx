import { createEvidenceStrategy } from './createEvidenceStrategy';

export const otherEvidenceStrategy = createEvidenceStrategy(
  'evidence.other_evidence',
  {
    diagramType: 'Proof',
    momentLabel: '凭证时刻',
  },
);
