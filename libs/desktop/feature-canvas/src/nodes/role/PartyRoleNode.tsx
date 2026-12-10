import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const partyRoleStrategy = createEntityStrategy('role.party', {
  diagramType: 'Role',
  token: CATEGORY_TOKENS.role,
});
