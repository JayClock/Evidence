import { useMemo, useCallback } from 'react';
import {
  computeContextScope,
  type DomainGraphLayout,
} from '@evidence/canvas-interaction';

/** A jump can target a collapsed owner. Resolve it against the full layout before revealing it. */
export function useContextScope(
  visible: DomainGraphLayout,
  full: DomainGraphLayout,
  selectedScope: string | null,
) {
  const scope = useMemo(
    () => computeContextScope(visible, selectedScope),
    [visible, selectedScope],
  );
  const scopeFor = useCallback(
    (id: string | null) => computeContextScope(full, id),
    [full],
  );
  return { scope, scopeFor };
}
