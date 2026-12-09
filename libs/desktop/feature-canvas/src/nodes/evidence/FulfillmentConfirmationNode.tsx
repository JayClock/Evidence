import { createEvidenceStrategy } from './createEvidenceStrategy';

export const fulfillmentConfirmationStrategy = createEvidenceStrategy(
  'evidence.fulfillment_confirmation',
  {
    diagramType: 'confirmation',
    momentLabel: '盖章确认',
  },
);
