import type {
  DeliveryReviewRoute,
  NegativeDefenseItem,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';

export type RouteNegativeCase = NegativeDefenseItem;

const statusLabels: Partial<Record<number, string>> = {
  403: '权限拒绝',
  422: '入参校验',
  409: '状态冲突',
  502: '外部能力错误',
  503: '外部能力不可用',
};
const statusOrder = [403, 409, 422, 502, 503];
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
  defenses: readonly NegativeDefenseItem[],
): RouteNegativeCase[] {
  return route.method === 'POST' ? [...defenses] : [];
}

export function deliveryNegativeStats({
  preview,
}: Pick<LiveDeliveryPreview, 'preview'>) {
  const cases = Object.values(preview.negativeDefenses).flatMap(
    (items) => items ?? [],
  );
  return {
    ruleCounterexamples: cases.filter(
      ({ origin }) => origin === 'rule_counterexample',
    ).length,
    derived: cases.filter(({ origin }) => origin === 'derived').length,
  };
}

export function negativeErrorCode(item: RouteNegativeCase): string | undefined {
  return item.responseBody?.code;
}
