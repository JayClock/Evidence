import { createContextStrategy } from './createContextStrategy';

export const domainContextStrategy = createContextStrategy('context.domain', {
  fill: 'color-mix(in srgb, var(--color-domain-participant-subtle) 55%, transparent)',
  border: 'var(--color-domain-participant-border)',
});
