import type { DeliveryReviewRoute } from '@evidence/desktop-contracts/delivery';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import { Badge, Button, cn, httpMethodStyle } from '@evidence/desktop-ui-kit';
import {
  whatIfRulesForStep,
  type DomainGraph,
  type StoryScene,
} from '@evidence/model-core';
import { fieldFor } from '@evidence/fulfillment';
import { ruleRejectionContract, type RuleAST } from '@evidence/schema';
import { Play } from 'lucide-react';
import { ContractFieldList } from './engineering/ContractFieldList';
import { CelRuleDetails } from './engineering/CelRuleDetails';
import { FulfillmentPairSection } from './engineering/FulfillmentPairSection';
import { InvariantRulesSection } from './engineering/InvariantRulesSection';

export interface StepRouteXRay {
  route: DeliveryReviewRoute;
  selectedForExport: boolean;
}

type StepRule = NonNullable<StoryScene['engineeringXRay']>['rules'][number];

export function StepEngineeringXRay({
  scene,
  binding,
  graph,
  quickMutate,
  onDispatchIntent,
  expanded,
  inLens = false,
  selectedField,
  timing,
  onOpenChainDebug,
  onOpenDomain,
}: {
  scene: Pick<
    StoryScene,
    'storyId' | 'stepId' | 'stepIndex' | 'engineeringXRay'
  > & { activity: { workObject: { entityId: string } } };
  binding?: StepRouteXRay;
  graph?: DomainGraph;
  quickMutate?: Pick<CanvasQuickMutatorActions, 'lockRequestInput'>;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  expanded: boolean;
  inLens?: boolean;
  selectedField?: string;
  timing?: StoryScene['timing'];
  onOpenChainDebug?: (sequence: number) => void;
  onOpenDomain?: (contextRef: string) => void;
}) {
  const { entityId } = scene.activity.workObject;
  const route = binding?.route;
  const entity = graph?.getEntity(route?.entityRef ?? entityId);
  const fields = route
    ? route.fields
    : graph
      ? graph
          .attributesOf(entityId)
          .map((attr) => fieldFor(attr, graph, entityId))
      : [];
  const serverFields = route
    ? [
        ...route.derived,
        ...route.stamped,
        ...route.serviceIds,
        ...route.serviceValues,
      ]
    : fields.filter(({ reason }) => reason !== 'caller');
  const inputs = fields.filter(({ reason }) => reason === 'caller');
  const output = route?.method === 'GET' ? route.outputFields : undefined;
  const xray = scene.engineeringXRay;
  const stepEntity = graph?.getEntity(entityId);
  const request =
    stepEntity?.kind === 'fulfillment_request' ? stepEntity : undefined;
  const liveRules =
    graph &&
    new Map(
      [
        ...graph.rulesAffecting(entityId),
        ...graph
          .rulesReferencing(entityId)
          .filter(
            ({ kind, trigger }) =>
              trigger?.subjectRef === entityId ||
              kind === 'invariant' ||
              kind === 'completion' ||
              kind === 'breach',
          ),
        ...(request ? whatIfRulesForStep(graph, entityId) : []),
      ].map((rule) => [rule.id, rule]),
    );
  const rules = liveRules ? [...liveRules.values()] : (xray?.rules ?? []);
  const fieldRules = new Set(
    [...inputs, ...serverFields, ...(output ?? [])].map(
      ({ ruleRef }) => ruleRef,
    ),
  );
  const countersFor = (rule: StepRule) =>
    rule.counterexamples?.filter(
      ({ storyId, atStepId }) =>
        storyId === scene.storyId && atStepId === scene.stepId,
    );
  const renderRule = (rule: RuleAST) =>
    graph && (
      <>
        <CelRuleDetails graph={graph} entityRef={entityId} rule={rule} />
        <RuleCounterexamples rule={rule} examples={countersFor(rule)} />
      </>
    );
  const context =
    stepEntity && 'contextRef' in stepEntity && stepEntity.contextRef
      ? graph?.getEntity(stepEntity.contextRef)
      : undefined;
  const roleLabels = (refs: readonly string[]) =>
    refs.map((id) => graph?.getEntity(id)?.label ?? id).join('、');
  const debugAction = onOpenChainDebug && (
    <Button
      type="button"
      size="xs"
      variant="outline"
      className="ml-auto"
      onClick={() => onOpenChainDebug(scene.stepIndex)}
    >
      <Play aria-hidden="true" data-icon="inline-start" /> 联调此步
    </Button>
  );
  return (
    <section
      aria-label="工程契约 X 光"
      data-engineering-contract=""
      tabIndex={-1}
      className={cn(
        'rounded-md border border-border bg-muted/50 p-2 text-xs',
        inLens
          ? 'flex h-full min-w-0 flex-col gap-2 overflow-hidden'
          : 'mx-2.5 mb-2',
      )}
    >
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center gap-2',
          inLens && 'max-h-20 overflow-auto overscroll-contain',
        )}
      >
        {route ? (
          <>
            <Badge style={httpMethodStyle(route.method)}>{route.method}</Badge>
            <code className="wrap-anywhere">{route.path}</code>
            <Badge variant={binding.selectedForExport ? 'outline' : 'warning'}>
              {binding.selectedForExport ? '已导出契约' : '未纳入导出'}
            </Badge>
          </>
        ) : (
          <span className="text-muted-foreground">待绑定 API 路由</span>
        )}
        <span className="text-muted-foreground">
          {output
            ? `输出 ${output.length}`
            : `Schema 入参 ${graph || route ? inputs.length : (xray?.inputs.length ?? 0)} · 派生/服务端 ${graph || route ? serverFields.length : (xray?.derived.length ?? 0)}`}
          {' · CEL '}
          {rules.length}
        </span>
        {!inLens && debugAction}
      </div>
      {expanded && (
        <div
          data-story-engineering-scroll={inLens ? '' : undefined}
          className={cn(
            'space-y-3',
            inLens
              ? 'min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain wrap-anywhere'
              : 'mt-2',
          )}
        >
          {inLens && timing?.rawIso && (
            <p
              data-story-field="asOf"
              tabIndex={-1}
              aria-current={selectedField === 'asOf' || undefined}
              className="aria-current:bg-accent"
            >
              演练时点 · <time dateTime={timing.rawIso}>{timing.rawIso}</time>
            </p>
          )}
          {route && (
            <section
              aria-label="权限与暴露面"
              className="rounded bg-dev-subtle p-2"
            >
              <dl className="flex flex-wrap gap-x-4 gap-y-1 wrap-anywhere">
                <div>
                  <dt className="inline text-muted-foreground">暴露级别：</dt>
                  <dd className="inline">
                    {route.exposure === 'external' ? '外部接口' : '内部接口'}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">调用角色：</dt>
                  <dd className="inline">
                    {roleLabels(route.allowedPartyRoleRefs) || '未声明'}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">
                    回调委托角色：
                  </dt>
                  <dd className="inline">
                    {roleLabels(route.allowedCallbackRoleRefs ?? []) || '无'}
                  </dd>
                </div>
              </dl>
            </section>
          )}
          <ContractFieldList
            selectedField={selectedField}
            fields={output ?? [...inputs, ...serverFields]}
            graph={graph}
            entity={entity}
            output={output !== undefined}
            quickMutate={quickMutate}
            onDispatchIntent={onDispatchIntent}
          />
          {graph && liveRules && (
            <>
              <InvariantRulesSection
                entityId={entityId}
                graph={graph}
                rules={rulesOfKind(liveRules, 'invariant')}
                renderRule={renderRule}
              />
              {request && (
                <FulfillmentPairSection
                  entity={request}
                  graph={graph}
                  decisions={[
                    ...rulesOfKind(liveRules, 'completion'),
                    ...rulesOfKind(liveRules, 'breach'),
                  ]}
                  renderRule={renderRule}
                />
              )}
            </>
          )}
          {rules.map((rule) => {
            const live = liveRules?.get(rule.id);
            if (
              live &&
              (rule.kind === 'invariant' ||
                (request &&
                  (rule.kind === 'completion' || rule.kind === 'breach')))
            )
              return null;
            const examples = countersFor(rule);
            const shownWithField =
              rule.kind === 'derivation' && fieldRules.has(rule.id);
            if (shownWithField && !examples?.length) return null;
            return (
              <div
                key={rule.id}
                className="space-y-1 rounded-md border border-border bg-surface p-2"
              >
                <p className="font-medium">CEL · {rule.label}</p>
                {!shownWithField &&
                  (live && graph ? (
                    <CelRuleDetails
                      graph={graph}
                      entityRef={entityId}
                      rule={live}
                    />
                  ) : (
                    <code className="block whitespace-pre-wrap wrap-anywhere">
                      {rule.expression}
                    </code>
                  ))}
                <RuleCounterexamples rule={rule} examples={examples} />
              </div>
            );
          })}
          {context?.category === 'context' &&
            context.kind === 'domain' &&
            onOpenDomain && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => onOpenDomain(context.id)}
              >
                查看所属聚合：{context.label}
              </Button>
            )}
        </div>
      )}
      {inLens && debugAction && (
        <div className="flex shrink-0">{debugAction}</div>
      )}
    </section>
  );
}

const rulesOfKind = (
  rules: ReadonlyMap<string, RuleAST>,
  kind: RuleAST['kind'],
) => [...rules.values()].filter((rule) => rule.kind === kind);

function RuleCounterexamples({
  rule,
  examples,
}: {
  rule: StepRule;
  examples: RuleAST['counterexamples'];
}) {
  const rejection = ruleRejectionContract(rule.kind);
  return examples?.map((example) => (
    <div key={example.id} className="text-warning">
      <p>
        反例 · {example.title}
        {rejection && ` · HTTP ${rejection.status}`}
      </p>
      {example.inputs && (
        <code className="wrap-anywhere">{JSON.stringify(example.inputs)}</code>
      )}
    </div>
  ));
}
