import type {
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DerivedNegativeDefenseItem,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import { canonicalStepRef } from '@evidence-poc/evidence-schema';

export type RouteNegativeCase =
  | (DerivedNegativeDefenseItem & { readonly origin: 'derived' })
  | {
      readonly origin: 'authored';
      readonly id: string;
      readonly status: number;
      readonly title: string;
      readonly narration?: string;
      readonly forkAnchor?: string;
      readonly actingRoleLabel?: string;
      readonly requestBody?: Readonly<Record<string, unknown>>;
      readonly responseBody?: unknown;
      readonly assertions?: Readonly<Record<string, unknown>>;
    };

const statusLabels: Partial<Record<number, string>> = {
  403: '权限拒绝',
  422: '入参校验',
  409: '状态冲突',
};
const statusOrder = [403, 422, 409];
const rank = (status: number) => {
  const index = statusOrder.indexOf(status);
  return index === -1 ? status : index;
};
export const byNegativeStatus = (
  a: { status: number },
  b: { status: number },
) => rank(a.status) - rank(b.status);

export function groupRouteNegativeCases(cases: readonly RouteNegativeCase[]) {
  const groups = new Map<number, RouteNegativeCase[]>();
  for (const item of cases.toSorted(byNegativeStatus)) {
    const entries = groups.get(item.status) ?? [];
    entries.push(item);
    groups.set(item.status, entries);
  }
  return Array.from(groups, ([status, items]) => ({
    status,
    label: [status, statusLabels[status]].filter(Boolean).join(' · '),
    items,
  }));
}

export function routeNegativeCasesOf(
  route: DeliveryReviewRoute,
  stories: ReadonlyMap<string, DeliveryStoryFlow>,
  defenses: readonly DerivedNegativeDefenseItem[],
): RouteNegativeCase[] {
  if (route.method !== 'POST') return [];
  const authored = route.examples.flatMap<RouteNegativeCase>((example) => {
    if (example.expectedStatus < 400) return [];
    const story = stories.get(example.storyId);
    const parent = story?.forkedFrom && stories.get(story.forkedFrom.storyId);
    const step = story?.steps.find(
      ({ stepId, inherited }) => !inherited && stepId === example.stepId,
    );
    const forkAnchor = parent
      ? `自「${parent.title}」${story.forkSequence === undefined ? '' : ` #${story.forkSequence}`} 分叉`
      : undefined;
    return [
      {
        origin: 'authored',
        id: canonicalStepRef(example.storyId, example.stepId),
        status: example.expectedStatus,
        title: story?.title ?? example.label,
        narration: example.description,
        forkAnchor,
        actingRoleLabel: step?.actorLabel,
        requestBody: example.requestBody,
        responseBody: example.responseBody,
        assertions: example.expect,
      },
    ];
  });
  return [
    ...authored,
    ...defenses.map((item) => ({ ...item, origin: 'derived' as const })),
  ];
}

export function deliveryNegativeStats({
  storyFlows,
  preview,
}: Pick<LiveDeliveryPreview, 'storyFlows' | 'preview'>) {
  return {
    authored: storyFlows.filter(
      ({ kind, steps }) =>
        kind === 'negative' ||
        steps.some(
          ({ expectedStatus, inherited }) =>
            !inherited && expectedStatus >= 400,
        ),
    ).length,
    derived: Object.values(preview.negativeDefenses).reduce(
      (count, items) => count + (items?.length ?? 0),
      0,
    ),
  };
}

export function negativeErrorCode(item: RouteNegativeCase): string | undefined {
  const body = item.responseBody;
  if (body && typeof body === 'object') {
    if ('code' in body && typeof body.code === 'string') return body.code;
    if ('error' in body && typeof body.error === 'string') return body.error;
  }
  if (item.origin === 'authored') {
    const code = item.assertions?.['$.code'] ?? item.assertions?.['$["code"]'];
    if (typeof code === 'string') return code;
  }
  return undefined;
}
