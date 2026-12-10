import { CATEGORY_TOKENS } from '../../colors';
import { createEntityStrategy } from '../shared/createEntityStrategy';

export const collapsedContextStrategy = createEntityStrategy(
  'virtual.collapsed_context',
  {
    diagramType: 'Context',
    token: CATEGORY_TOKENS.role,
  },
);
