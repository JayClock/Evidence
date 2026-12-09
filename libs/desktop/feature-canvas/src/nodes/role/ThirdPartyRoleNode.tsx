import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const thirdPartyRoleStrategy = createEntityStrategy('role.third_party', {
  diagramType: '3rd system',
  token: CATEGORY_TOKENS.role,
});
