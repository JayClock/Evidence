import type {
  ApiNetwork,
  HypermediaLink,
} from '@evidence-poc/evidence-api/delivery';
import type {
  DeliveryFuzzReadiness,
  NegativeDefenseItem,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  projectAcceptanceTests,
  type DerivedFlowMeta,
} from '@evidence-poc/evidence-acceptance/projection';
import type {
  DeliveryContract,
  DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';
import {
  DomainModelValidationError,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

const defenseTitle = {
  'auth.forbidden_role': () => '无权角色尝试调用',
  'input.missing_required': (field: string) => `缺少必填字段「${field}」`,
  'input.forbidden_field': (field: string) => `提交只读字段「${field}」`,
  'state.duplicate_singleton': () => '重复提交同一业务请求',
  'state.breach_not_open': () => '违约处置尚未开放时尝试提交',
  'state.deadline_expired': () => '超过履约期限后尝试提交确认',
  'capability.error': (error: string) => `外部能力错误 ${error}`,
} satisfies Record<DerivedFlowMeta['rule'], (key: string) => string>;

function negativeDefensesOf(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  openapi: DeliveryContract,
  delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] },
): LiveDeliveryPreview['preview']['negativeDefenses'] {
  if (
    !document.stories.length ||
    !routes.some(({ method }) => method === 'POST')
  )
    return {};

  const labels = new Map(document.entities.map(({ id, label }) => [id, label]));
  const byRoute = new Map<string, NegativeDefenseItem[]>();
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

function fuzzReadinessOf(openapi: DeliveryContract): DeliveryFuzzReadiness {
  const errorSchemaDeclared = Object.hasOwn(
    openapi.components.schemas,
    'ErrorResponse',
  );
  const writes = Object.values(openapi.paths).flatMap(({ post }) => post ?? []);
  const badRequestDeclared =
    writes.length > 0 &&
    writes.every(
      ({ responses }) =>
        responses !== undefined && Object.hasOwn(responses, '400'),
    );
  return {
    ready: errorSchemaDeclared && badRequestDeclared,
    errorSchemaDeclared,
    badRequestDeclared,
    recommendedCommand:
      'uvx schemathesis run .evidence/delivery/release/openapi.json --url http://localhost:3000',
  };
}

export function negativeDeliveryPreviewOf(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  openapi: DeliveryContract,
  delivery?: { network: ApiNetwork; hypermedia: readonly HypermediaLink[] },
): Pick<LiveDeliveryPreview['preview'], 'negativeDefenses' | 'fuzzReadiness'> {
  return {
    negativeDefenses: negativeDefensesOf(document, routes, openapi, delivery),
    fuzzReadiness: fuzzReadinessOf(openapi),
  };
}
