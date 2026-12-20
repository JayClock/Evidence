import { useLayoutEffect, useMemo, useState } from 'react';

import type {
  DiagnosticIndex,
  DomainGraph,
  FlowScenarioTrace,
} from '@evidence/model-core';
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
  flows?: readonly FlowScenarioTrace[],
  initiallyTechnical = false,
) => {
  const [category, setCategory] = useState<LedgerCategory>('all');
  const [query, setQuery] = useState('');
  const [technical, setShowTechnical] = useState<boolean>();
  useLayoutEffect(() => {
    if (active) setShowTechnical((value) => value ?? initiallyTechnical);
  }, [active, initiallyTechnical]);
  const showTechnical = technical ?? initiallyTechnical;
  const projected = useMemo(
    () =>
      active ? projectEntityLedger(graph, diagnostics, routes, flows) : [],
    [active, graph, diagnostics, routes, flows],
  );
  const counts = useMemo(() => countLedgerCategories(projected), [projected]);
  const rows = useMemo(
    () => filterEntityLedger(projected, category, query),
    [projected, category, query],
  );
  return {
    category,
    setCategory,
    query,
    setQuery,
    counts,
    rows,
    showTechnical,
    setShowTechnical,
  };
};
