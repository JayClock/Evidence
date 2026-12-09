import { createEvidenceStrategy } from './createEvidenceStrategy';

export const otherEvidenceStrategy = createEvidenceStrategy(
  'evidence.other_evidence',
  {
    diagramType: 'evidence',
    momentLabel: '凭证时刻',
  },
);
