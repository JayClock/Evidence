import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  assign,
  createActor,
  setup,
  type ActorRefFrom,
  type SnapshotFrom,
} from 'xstate';
import type { remoteProjection } from '../../state/remoteProjection';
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
  | {
      kind: 'story';
      flowId: string;
      stepRef?: string;
      fieldName?: string;
      stage?: Exclude<StoryStageView, { kind: 'story' }>;
    }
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

interface DestinationVisit {
  source: ToolSource;
  target: Destination;
  reading?: GlossaryReading;
}
interface Visit extends DestinationVisit {
  previous?: Visit;
}
type Modal = 'glossary' | 'delivery' | 'comparison';
type Passage = {
  surface?: Modal;
  accepts?: (target: EventTarget | null) => boolean;
  leavingGlossary: boolean;
  run: () => Visit | undefined;
};
type NavigationEvent =
  | { type: 'GO'; passage: Passage }
  | { type: 'CLOSED'; surface: Modal }
  | { type: 'ARRIVED'; visit?: Visit }
  | { type: 'CLEAR' };

// The source modal must release its focus scope before the destination opens.
// While it closes, duplicate clicks cannot schedule a second trip or pop a parent.
const navigation = setup({
  types: {
    context: {} as { visit?: Visit; pending?: Passage },
    events: {} as NavigationEvent,
  },
  actions: {
    run: ({ context, self }) =>
      self.send({ type: 'ARRIVED', visit: context.pending!.run() }),
  },
}).createMachine({
  context: {},
  initial: 'ready',
  on: {
    CLEAR: {
      target: '.ready',
      actions: assign({ visit: undefined, pending: undefined }),
    },
  },
  states: {
    ready: {
      on: {
        GO: {
          target: 'closing',
          actions: assign({
            pending: ({ event }) => event.passage,
            visit: undefined,
          }),
        },
      },
    },
    closing: {
      always: {
        guard: ({ context }) => !context.pending?.surface,
        target: 'moving',
      },
      on: {
        CLOSED: {
          guard: ({ context, event }) =>
            context.pending?.surface === event.surface,
          target: 'moving',
        },
      },
    },
    moving: {
      entry: 'run',
      on: {
        ARRIVED: {
          target: 'ready',
          actions: assign({
            visit: ({ event }) => event.visit,
            pending: undefined,
          }),
        },
      },
    },
  },
});

export function useToolReturn(
  projection: ReturnType<typeof remoteProjection>,
  modal:
    | { surface: Modal; element: () => Element | null; close: () => void }
    | undefined,
  cursor: number,
) {
  const { handle, client } = projection;
  const revision = client.revision();
  const scope = useMemo(() => ({ handle, revision }), [handle, revision]);
  const actor = useRef<ActorRefFrom<typeof navigation>>(null);
  const [snapshot, setSnapshot] = useState<SnapshotFrom<typeof navigation>>();
  useLayoutEffect(() => {
    const next = createActor(navigation);
    const subscription = next.subscribe(setSnapshot);
    actor.current = next.start();
    return () => {
      actor.current = null;
      subscription.unsubscribe();
      next.stop();
    };
  }, [scope]);
  const clear = useCallback(() => {
    const current = actor.current;
    const context = current?.getSnapshot().context;
    if (context?.visit || context?.pending) current?.send({ type: 'CLEAR' });
  }, []);
  const surface = modal?.surface;
  useLayoutEffect(() => {
    // Reversing an exit or selecting a different step cancels the old handoff.
    if (actor.current?.getSnapshot().matches('closing') && surface) clear();
  }, [surface, clear]);
  useLayoutEffect(() => {
    if (actor.current?.getSnapshot().matches('closing')) clear();
  }, [cursor, clear]);
  const visit = snapshot?.context.visit;
  const valid = () =>
    projection.handle === handle &&
    client.revision() === revision &&
    !client.isDocumentLocked();
  const go = (run: Passage['run'], wait: boolean, leavingGlossary = false) => {
    const current = actor.current;
    if (
      !current ||
      current.getSnapshot() !== snapshot ||
      !snapshot.matches('ready') ||
      !valid()
    )
      return;
    const source = wait ? modal : undefined;
    const element = source?.element();
    current.send({
      type: 'GO',
      passage: {
        surface: source?.surface,
        accepts: (target) => target === element,
        leavingGlossary,
        run: () => (valid() ? run() : undefined),
      },
    });
    source?.close();
  };
  const open = (
    next: DestinationVisit,
    navigate?: () => boolean | Destination,
  ) => {
    go(
      () => {
        const result = navigate?.() ?? true;
        if (!result) return visit;
        const target = result === true ? next.target : result;
        const previous =
          target.kind === 'glossary' ||
          visit?.target.kind === 'glossary' ||
          visit?.source === 'glossary'
            ? visit
            : undefined;
        return { ...next, target, previous };
      },
      !!navigate,
      next.source === 'glossary',
    );
  };
  const back = (restore: (frame: Visit) => void) => {
    if (!visit) return;
    go(() => {
      restore(visit);
      return visit.previous;
    }, true);
  };
  const handoffModal = (run: () => void) =>
    go(() => {
      run();
      return undefined;
    }, true);
  const release = (closed: Modal, target: EventTarget | null) => {
    const current = actor.current;
    const pending = current?.getSnapshot().context.pending;
    if (!current || pending?.surface !== closed) return false;
    if (!pending.accepts?.(target)) return true;
    current.send({ type: 'CLOSED', surface: closed });
    return true;
  };
  return {
    open,
    back,
    clear,
    handoffModal,
    release,
    visit,
    leavingGlossary: snapshot?.context.pending?.leavingGlossary ?? false,
    label:
      visit &&
      '返回' +
        (visit.source === 'bruno' || visit.source === 'openapi' ? ' ' : '') +
        labels[visit.source],
  };
}
export type ToolReturn = ReturnType<typeof useToolReturn>;
