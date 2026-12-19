import { useMemo, useState } from 'react';

import type { DiagnosticIndex, DomainGraph } from '@evidence/model-core';
import {
  countLedgerCategories,
  filterEntityLedger,
  projectEntityLedger,
  type LedgerCategory,
  type LedgerRoute,
} from './entityLedgerProjection';

export const useEntityLedger = (
  graph: DomainGraph,
  diagnostics: DiagnosticIndex | null,
  active: boolean,
  routes?: readonly LedgerRoute[],
) => {
  const [category, setCategory] = useState<LedgerCategory>('all');
  const [query, setQuery] = useState('');
  const projected = useMemo(
    () => (active ? projectEntityLedger(graph, diagnostics, routes) : []),
    [active, graph, diagnostics, routes],
  );
  const counts = useMemo(() => countLedgerCategories(projected), [projected]);
  const rows = useMemo(
    () => filterEntityLedger(projected, category, query),
    [projected, category, query],
  );
  return { category, setCategory, query, setQuery, counts, rows };
};
