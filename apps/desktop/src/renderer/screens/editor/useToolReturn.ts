import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';

const labels = {
  comparison: '双例同屏对照',
  review: '审阅记录',
  comments: '修改意见',
  fields: '字段审阅',
  domain: '聚合生命周期',
  ledger: '实体总台账',
  check: '交付诊断',
  openapi: 'OpenAPI 契约',
  diff: '会话变更',
  bruno: 'Bruno 验收',
};
export type ToolSource = keyof typeof labels;
type Destination =
  | { kind: 'story'; flowId: string; stepRef?: string; fieldName?: string }
  | { kind: 'entity'; entityId: string }
  | { kind: 'debug'; flowId: string; intent: ChainStepOpenIntent };

interface Visit {
  source: ToolSource;
  target: Destination;
  request: number;
  revision: number;
}

// The editor is keyed by workspace. A successor may run after its modal unmounts.
export function useToolReturn(revision: number) {
  const [visit, setVisit] = useState<Visit>();
  const generation = useRef(0);
  const clear = useCallback(() => {
    generation.current++;
    setVisit(undefined);
  }, []);
  useLayoutEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const begin = (source: ToolSource, target: Destination): Visit => {
    clear();
    return { source, target, request: generation.current, revision };
  };
  const pending = (request: Visit) => request.request === generation.current;
  const publish = (request: Visit) => {
    if (pending(request)) setVisit(request);
  };
  const consume = () => {
    if (!visit || !pending(visit)) return;
    clear();
    return visit.source;
  };
  return {
    begin,
    pending,
    publish,
    consume,
    clear,
    visit,
    label:
      visit &&
      '返回' +
        (visit.source === 'bruno' || visit.source === 'openapi' ? ' ' : '') +
        labels[visit.source],
  };
}
