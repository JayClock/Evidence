import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const domainRoleStrategy = createEntityStrategy('role.domain', {
  diagramType: 'Role',
  token: CATEGORY_TOKENS.role,
});
