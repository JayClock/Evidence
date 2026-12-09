import { createEvidenceStrategy } from './createEvidenceStrategy';

export const proposalStrategy = createEvidenceStrategy('evidence.proposal', {
  diagramType: 'proposal',
});
