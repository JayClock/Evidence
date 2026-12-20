import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type {
  GlossaryOccurrence,
  TermRef,
} from '@evidence/desktop-feature-ledger';
import type {
  ChainStepDrawer,
  DeliverySheet,
} from '@evidence/desktop-feature-delivery';
import type { StoryVariationComparison } from '@evidence/desktop-feature-story';
import type { StoryStageView } from './useEditorSurfaces';

export interface GlossaryReading {
  requestId: number;
  target?: TermRef;
  occurrence?: GlossaryOccurrence;
  followTerm?: { term: TermRef; id: number };
}

export type GlossaryOrigin =
  | {
      kind: 'comparison';
      stage: Extract<StoryStageView, { kind: 'variation_compare' }>;
      state: React.ComponentProps<
        typeof StoryVariationComparison
      >['restoreState'];
    }
  | {
      kind: 'delivery';
      tab: React.ComponentProps<typeof DeliverySheet>['tab'];
      state: NonNullable<
        React.ComponentProps<typeof DeliverySheet>['restoreConceptState']
      >['state'];
    }
  | {
      kind: 'chain';
      state: NonNullable<
        React.ComponentProps<typeof ChainStepDrawer>['restoreConceptState']
      >['state'];
    };

const labels = {
  comparison: '双例同屏对照',
  review: '审阅记录',
  comments: '修改意见',
  fields: '字段审阅',
  domain: '聚合生命周期',
  glossary: '概念词典',
  chain: '链式联调',
  check: '交付诊断',
  openapi: 'OpenAPI 契约',
  diff: '会话变更',
  bruno: 'Bruno 验收',
};
export type ToolSource = keyof typeof labels;
type Destination =
  | { kind: 'story'; flowId: string; stepRef?: string; fieldName?: string }
  | { kind: 'entity'; entityId: string }
  | { kind: 'glossary'; origin: GlossaryOrigin }
  | { kind: 'delivery'; routeId: string }
  | { kind: 'read'; flowId: string; stepKey: string }
  | {
      kind: 'sample';
      preview: NonNullable<
        React.ComponentProps<typeof ChainStepDrawer>['glossaryPreview']
      >;
    }
  | { kind: 'conversation'; contextId?: string }
  | { kind: 'debug'; flowId: string; intent: ChainStepOpenIntent };

interface Visit {
  source: ToolSource;
  target: Destination;
  request: number;
  revision: number;
  reading?: GlossaryReading;
  previous?: Visit;
}

export interface ToolReturn {
  visit?: Visit;
  leavingGlossary: boolean;
  label?: string;
  begin: (
    source: ToolSource,
    target: Destination,
    reading?: GlossaryReading,
  ) => Visit;
  pending: (request: Visit) => boolean;
  publish: (request: Visit) => void;
  consume: (
    restore: (frame: Visit) => void,
    handoff?: (run: () => void) => void,
  ) => void;
  clear: () => void;
}

// The editor is keyed by workspace. A successor may run after its modal unmounts.
export function useToolReturn(revision: number): ToolReturn {
  const [visit, setVisit] = useState<Visit>();
  const [leavingGlossary, setLeavingGlossary] = useState(false);
  const generation = useRef(0);
  const clear = useCallback(() => {
    generation.current++;
    setLeavingGlossary(false);
    setVisit(undefined);
  }, []);
  useLayoutEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const begin = (
    source: ToolSource,
    target: Destination,
    reading?: GlossaryReading,
  ): Visit => {
    clear();
    setLeavingGlossary(source === 'glossary');
    // A lookup from a tool and the subsequent visit back to that tool nest.
    const previous =
      target.kind === 'glossary' || visit?.target.kind === 'glossary'
        ? visit
        : undefined;
    return {
      source,
      target,
      request: generation.current,
      revision,
      reading,
      previous,
    };
  };
  const pending = (request: Visit) => request.request === generation.current;
  const publish = (request: Visit) => {
    if (!pending(request)) return;
    setLeavingGlossary(false);
    setVisit(request);
  };
  const consume = (
    restore: (frame: Visit) => void,
    handoff?: (run: () => void) => void,
  ) => {
    if (!visit || !pending(visit)) return;
    clear();
    const request = generation.current;
    const resume = () => {
      if (generation.current !== request) return;
      if (visit.previous) setVisit({ ...visit.previous, request });
      restore(visit);
    };
    if (handoff) handoff(resume);
    else resume();
  };
  return {
    begin,
    pending,
    publish,
    consume,
    clear,
    visit,
    leavingGlossary,
    label:
      visit &&
      '返回' +
        (visit.source === 'bruno' || visit.source === 'openapi' ? ' ' : '') +
        labels[visit.source],
  };
}
