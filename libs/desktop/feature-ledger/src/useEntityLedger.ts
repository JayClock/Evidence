import { useMemo, useState } from 'react';

import type { DiagnosticIndex } from '@evidence-poc/desktop-feature-canvas';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  countLedgerCategories,
  filterEntityLedger,
  projectEntityLedger,
  type LedgerCategory,
  type LedgerRoute,
} from './entityLedgerProjection';

export const useEntityLedger = (
  document: DomainModelDocument,
  diagnostics: DiagnosticIndex | null,
  active: boolean,
  routes?: readonly LedgerRoute[],
  devMode = true,
) => {
  const [category, setCategory] = useState<LedgerCategory>('all');
  const [query, setQuery] = useState('');
  const projected = useMemo(
    () => (active ? projectEntityLedger(document, diagnostics, routes) : []),
    [active, document, diagnostics, routes],
  );
  const counts = useMemo(() => countLedgerCategories(projected), [projected]);
  const rows = useMemo(
    () => filterEntityLedger(projected, category, query, devMode),
    [projected, category, query, devMode],
  );
  return { category, setCategory, query, setQuery, counts, rows };
};
