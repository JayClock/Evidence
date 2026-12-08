import { useMemo, useState } from 'react';

import type { DiagnosticIndex } from '@evidence-poc/evidence-agent-sensors/browser';
import type {
  DomainGraph,
  LedgerRoute,
} from '@evidence-poc/evidence-model-core';
import {
  countLedgerCategories,
  filterEntityLedger,
  projectEntityLedger,
  type LedgerCategory,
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
