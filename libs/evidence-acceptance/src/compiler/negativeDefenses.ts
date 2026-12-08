import type {
  ApiNetwork,
  HypermediaLink,
  DeliveryContract,
  DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import {
  DomainModelValidationError,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { projectAcceptanceTests } from './projectSuite.js';
import type { DerivedFlowMeta, RuleCounterexampleMeta } from './types.js';

interface NegativeDefenseEvidence {
  readonly id: string;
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
    readonly code: string;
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

const defenseTitle = {
  'auth.forbidden_role': () => '无权角色尝试调用',
  'input.missing_required': (field: string) => `缺少必填字段「${field}」`,
  'input.forbidden_field': (field: string) => `提交只读字段「${field}」`,
  'state.duplicate_singleton': () => '重复提交同一业务请求',
  'state.breach_not_open': () => '违约处置尚未开放时尝试提交',
  'state.deadline_expired': () => '超过履约期限后尝试提交确认',
  'capability.error': (error: string) => `外部能力错误 ${error}`,
} satisfies Record<DerivedFlowMeta['rule'], (key: string) => string>;

export function negativeDefensesOf(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  openapi: DeliveryContract,
  delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] },
): Readonly<Partial<Record<string, readonly RouteNegativeCase[]>>> {
  if (
    !document.stories.length ||
    !routes.some(({ method }) => method === 'POST')
  )
    return {};

  const labels = new Map(document.entities.map(({ id, label }) => [id, label]));
  const byRoute = new Map<string, RouteNegativeCase[]>();
  try {
    const { flows } = projectAcceptanceTests(
      document,
      routes,
      undefined,
      openapi,
      {
        includeDerivedNegative: true,
        delivery,
      },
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
      const step = steps.at(-1);
      if (!step) continue;
      const { status, route, assertions, inputs, actingRoleRef } = step;
      const code = assertions['$.code'];
      if (typeof code !== 'string') continue;
      const items = byRoute.get(route.id) ?? [];
      items.push({
        id,
        ...meta,
        status,
        actingRoleLabel: labels.get(actingRoleRef) ?? '未授权角色',
        reusedSteps: steps
          .slice(0, -1)
          .map(({ ref, route: { summary, method, path } }) => ({
            ref,
            summary,
            method,
            path,
          })),
        requestBody: inputs,
        responseBody: {
          code,
          ...(counterexample && { failedRuleRef: counterexample.ruleRef }),
        },
        assertions,
      });
      byRoute.set(route.id, items);
    }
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
  return Object.fromEntries(byRoute);
}
