import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const evidenceRoleStrategy = createEntityStrategy('role.evidence', {
  diagramType: 'evidence',
  token: CATEGORY_TOKENS.role,
  radius: 2,
});
