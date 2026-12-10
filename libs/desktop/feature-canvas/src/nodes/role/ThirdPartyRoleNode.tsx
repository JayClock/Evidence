import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const thirdPartyRoleStrategy = createEntityStrategy('role.third_party', {
  diagramType: 'Role',
  token: CATEGORY_TOKENS.role,
});
