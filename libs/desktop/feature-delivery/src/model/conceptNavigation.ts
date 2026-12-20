import type { DeliveryReviewRoute } from '@evidence/desktop-contracts/delivery';
import type { StoryStepLocation } from '@evidence/model-core';

export type DeliveryConceptLookup = (
  entityId: string,
  attribute?: string,
  location?: Pick<StoryStepLocation, 'flowId' | 'stepKey'> &
    Partial<Omit<StoryStepLocation, 'flowId' | 'stepKey'>>,
) => void;

export interface ConceptSurfacePosition {
  focusKey: string;
  scroll: Record<string, { top: number; left: number }>;
  openDetails: string[];
}

export function captureConceptPosition(
  root: HTMLElement | null,
  focusKey: string,
): ConceptSurfacePosition {
  return {
    focusKey,
    scroll: Object.fromEntries(
      Array.from(
        root?.querySelectorAll<HTMLElement>('[data-concept-scroll]') ?? [],
        (node) => [
          node.dataset.conceptScroll!,
          { top: node.scrollTop, left: node.scrollLeft },
        ],
      ),
    ),
    openDetails: Array.from(
      root?.querySelectorAll<HTMLDetailsElement>(
        'details[data-concept-details][open]',
      ) ?? [],
      (node) => node.dataset.conceptDetails!,
    ),
  };
}

export function restoreConceptPosition(
  root: HTMLElement,
  position: ConceptSurfacePosition,
) {
  for (const node of root.querySelectorAll<HTMLDetailsElement>(
    'details[data-concept-details]',
  )) {
    node.open = position.openDetails.includes(node.dataset.conceptDetails!);
  }
  for (const node of root.querySelectorAll<HTMLElement>(
    '[data-concept-scroll]',
  )) {
    const saved = position.scroll[node.dataset.conceptScroll!];
    if (saved) {
      node.scrollTop = saved.top;
      node.scrollLeft = saved.left;
    }
  }
  let fallback: HTMLElement | undefined;
  for (const node of root.querySelectorAll<HTMLElement>(
    '[data-concept-focus], [data-concept-fallback]',
  )) {
    if (
      node.closest('[hidden], details:not([open])') ||
      node.matches(':disabled')
    )
      continue;
    if (node.dataset.conceptFocus === position.focusKey) {
      node.focus({ preventScroll: true });
      return;
    }
    if (!fallback && node.hasAttribute('data-concept-fallback'))
      fallback = node;
  }
  fallback?.focus({ preventScroll: true });
}

export const conceptFocusKey = (
  scope: string,
  entityId: string,
  attribute?: string,
) => JSON.stringify([scope, entityId, attribute]);

export function contractFieldGroups(route: DeliveryReviewRoute) {
  return route.purpose === 'read'
    ? [
        {
          title: '输出字段',
          fields: route.responseFields ?? route.outputFields,
        },
      ]
    : [
        { title: '调用方提交', fields: route.fields },
        { title: '服务端生成', fields: route.serviceIds },
        { title: '服务端返回', fields: route.serviceValues },
        { title: '服务端派生', fields: route.derived },
        { title: '服务端打点', fields: route.stamped },
      ];
}

export function isModeledContractField(
  route: DeliveryReviewRoute,
  name: string,
) {
  return (
    !route.subjectInputs?.some((input) => input.name === name) &&
    !(route.requestRefs !== undefined && name === 'request_ids')
  );
}
