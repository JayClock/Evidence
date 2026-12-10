import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const thingParticipantStrategy = createEntityStrategy(
  'participant.thing',
  {
    diagramType: 'Thing',
    token: CATEGORY_TOKENS.participant,
  },
);
