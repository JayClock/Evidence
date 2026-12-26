import type {
  ApiNetwork,
  HypermediaLink,
  DeliveryContract,
  DeliveryRoute,
} from '@evidence/api/delivery';
import { DomainModelValidationError } from '@evidence/model-core';
import {
  isProblemCode,
  isProblemHttpStatus,
} from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import { projectAcceptanceTests } from './projectSuite.js';
import { acceptanceOccurrenceOf } from './acceptancePlan.js';
import type { AcceptanceOccurrence } from './acceptancePlanSchema.js';
import { fieldProblem, problemBody } from '@evidence/api/delivery';
import type {
  AcceptanceExecutionPolicy,
  AcceptanceFlow,
  DerivedFlowMeta,
  RuleCounterexampleMeta,
} from './types.js';

interface NegativeDefenseEvidence {
  readonly id: string;
  /** The check and its source can have different routes. */
  readonly occurrence?: AcceptanceOccurrence;
  readonly sourceOccurrence?: AcceptanceOccurrence;
  readonly status: number;
  readonly title: string;
  readonly actingRoleLabel: string;
  readonly reusedSteps: readonly {
    readonly ref: string;
    readonly summary: string;
    readonly method: DeliveryRoute['method'];
    readonly path: string;
  }[];
  readonly requestBody: Readonly<Record<string, unknown>>;
  readonly responseBody: {
    readonly status?: number;
    readonly code?: string;
    readonly failedRuleRef?: string;
  };
  readonly assertions?: Readonly<Record<string, unknown>>;
}

export type RouteNegativeCase = NegativeDefenseEvidence &
  (
    | { readonly origin: 'derived'; readonly derivation: DerivedFlowMeta }
    | {
        readonly origin: 'rule_counterexample';
        readonly counterexample: RuleCounterexampleMeta;
      }
  );

export function routeNegativeCasesOf(
  route: Pick<DeliveryRoute, 'method'>,
  defenses: readonly RouteNegativeCase[],
): RouteNegativeCase[] {
  return route.method !== 'GET'
    ? [...defenses]
    : defenses.filter(
        (item) =>
          item.origin === 'derived' &&
          [
            'resource.missing',
            'method.notAllowed',
            'auth.unauthenticated',
            'auth.foreign_instance',
            'cache.conditional_get',
          ].includes(item.derivation.rule),
      );
}

const statusLabels: Partial<Record<number, string>> = {
  304: '条件缓存命中',
  401: '未认证',
  403: '权限拒绝',
  412: '版本过期',
  405: '方法未开放',
  404: '资源不可见',
  422: '入参校验',
  409: '状态冲突',
  502: '外部能力错误',
  503: '外部能力不可用',
};
const statusOrder = [304, 401, 403, 404, 405, 409, 422, 502, 503];
const rank = (status: number) => {
  const index = statusOrder.indexOf(status);
  return index === -1 ? status : index;
};
export const byNegativeStatus = (
  a: { status: number },
  b: { status: number },
) => rank(a.status) - rank(b.status);

export function groupRouteNegativeCases(cases: readonly RouteNegativeCase[]) {
  const groups = Map.groupBy(
    cases.toSorted(byNegativeStatus),
    (item) => item.status,
  );
  return Array.from(groups, ([status, items]) => ({
    status,
    label: [status, statusLabels[status]].filter(Boolean).join(' · '),
    items,
  }));
}

const defenseTitle = {
  'domain.before_write': () => '当前状态不可编辑',
  'domain.on_write': () => '违反聚合不变量',
  'request.preconditionFailed': () => '聚合版本过期',
  'resource.missing': () => '领域资源不存在',
  'method.notAllowed': () => '写方法未开放',
  'auth.forbidden_role': () => '无权角色尝试调用',
  'auth.unauthenticated': () => '未认证调用',
  'auth.foreign_instance': () => '同角色异主体访问',
  'idempotency.replay': () => '同键同体重放',
  'idempotency.conflict': () => '同键异体冲突',
  'cache.conditional_get': () => '条件 GET',
  'concurrency.singleton_race': () => '单例并发竞争',
  'input.missing_required': (field: string) => `缺少必填字段「${field}」`,
  'input.forbidden_field': (field: string) => `提交只读字段「${field}」`,
  'state.duplicate_singleton': () => '重复提交同一业务请求',
  'state.breach_not_open': () => '违约处置尚未开放时尝试提交',
  'state.deadline_expired': () => '超过履约期限后尝试提交确认',
  'capability.error': (error: string) => `外部能力错误 ${error}`,
} satisfies Record<DerivedFlowMeta['rule'], (key: string) => string>;

export function negativeDefensesOf(
  ...args: Parameters<typeof acceptanceReviewOf>
) {
  return acceptanceReviewOf(...args).negativeDefenses;
}

/** Share a single compilation between defenses and the live Bruno preview. */
export function acceptanceReviewOf(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  openapi: DeliveryContract,
  delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] },
  execution?: AcceptanceExecutionPolicy,
): {
  flows: readonly AcceptanceFlow[];
  state: 'empty' | 'compiled' | 'compilation-gap';
  negativeDefenses: Readonly<
    Partial<Record<string, readonly RouteNegativeCase[]>>
  >;
} {
  if (
    !document.stories.length &&
    !document.domainStories?.length &&
    !document.readStories.length
  )
    return { state: 'empty', flows: [], negativeDefenses: {} };
  const labels = new Map(document.entities.map(({ id, label }) => [id, label]));
  const byRoute = new Map<string, RouteNegativeCase[]>();
  try {
    const { flows, storyReadiness } = projectAcceptanceTests(
      document,
      routes,
      undefined,
      openapi,
      {
        includeDerivedNegative: true,
        delivery,
        execution,
      },
    );
    const authored = flows.filter((flow) => flow.origin === 'authored');
    const sources = new Map(
      authored.map(({ id, steps }) => [
        id,
        new Map(steps.map((step) => [step.ref, step])),
      ]),
    );
    for (const { id, origin, derivation, counterexample, steps } of flows) {
      if (origin === 'authored') continue;
      const meta = derivation
        ? {
            origin: 'derived' as const,
            derivation,
            title: defenseTitle[derivation.rule](derivation.distinguishingKey),
          }
        : counterexample && {
            origin: 'rule_counterexample' as const,
            counterexample,
            title: counterexample.title,
          };
      if (!meta) continue;
      const source = derivation ?? counterexample;
      const sourceStep =
        source && sources.get(source.sourceFlowId)?.get(source.sourceStepRef);
      const check = steps.findIndex(
        ({ provenance }) => provenance?.purpose === 'negative',
      );
      const step = steps[check];
      if (!source || !sourceStep || !step) continue;
      const { status, route, assertions, inputs, actingRoleRef } = step;
      const code = assertions['$.code'];
      const items = byRoute.get(route.id) ?? [];
      items.push({
        id,
        occurrence: acceptanceOccurrenceOf(id, step, id),
        sourceOccurrence: acceptanceOccurrenceOf(
          source.sourceFlowId,
          sourceStep,
        ),
        ...meta,
        status,
        actingRoleLabel: labels.get(actingRoleRef) ?? '未授权角色',
        reusedSteps: steps
          .slice(0, check)
          .map(({ ref, route: { summary, method, path } }) => ({
            ref,
            summary,
            method,
            path,
          })),
        requestBody: inputs,
        responseBody:
          isProblemCode(code) && isProblemHttpStatus(status)
            ? problemBody(
                status,
                code,
                route.path.replace(/\{([^}]+)\}/g, 'example-$1'),
                {
                  failedRuleRef: counterexample?.ruleRef,
                  errors: derivation?.rule.startsWith('input.')
                    ? [fieldProblem(derivation.distinguishingKey, code)]
                    : undefined,
                },
              )
            : status >= 400
              ? { status }
              : {},
        assertions,
      });
      byRoute.set(route.id, items);
    }
    return {
      state: storyReadiness.some(
        ({ template, fullyReady }) => !template && !fullyReady,
      )
        ? 'compilation-gap'
        : flows.length
          ? 'compiled'
          : 'empty',
      flows,
      negativeDefenses: Object.fromEntries(byRoute),
    };
  } catch (error) {
    // The live contract can still be reviewed while a draft fails acceptance compilation.
    if (
      !(error instanceof DomainModelValidationError) &&
      !(
        error instanceof Error &&
        error.message.startsWith('ACCEPTANCE_INVALID:')
      )
    )
      throw error;
  }
  return { state: 'compilation-gap', flows: [], negativeDefenses: {} };
}
