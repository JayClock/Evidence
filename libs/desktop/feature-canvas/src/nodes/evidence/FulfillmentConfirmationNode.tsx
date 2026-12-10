import { createEvidenceStrategy } from './createEvidenceStrategy';

export const fulfillmentConfirmationStrategy = createEvidenceStrategy(
  'evidence.fulfillment_confirmation',
  {
    diagramType: 'FC',
    momentLabel: '盖章确认',
  },
);
