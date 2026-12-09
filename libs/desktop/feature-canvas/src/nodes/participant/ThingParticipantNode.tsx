import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const thingParticipantStrategy = createEntityStrategy(
  'participant.thing',
  {
    diagramType: 'thing',
    token: CATEGORY_TOKENS.participant,
  },
);
