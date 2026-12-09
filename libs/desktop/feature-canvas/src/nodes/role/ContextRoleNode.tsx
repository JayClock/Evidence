import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const contextRoleStrategy = createEntityStrategy('role.context', {
  diagramType: 'context',
  token: CATEGORY_TOKENS.role,
});
