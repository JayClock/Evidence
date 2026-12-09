import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const partyParticipantStrategy = createEntityStrategy(
  'participant.party',
  {
    diagramType: 'party',
    token: CATEGORY_TOKENS.participant,
  },
);
