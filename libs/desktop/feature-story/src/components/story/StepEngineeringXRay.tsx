import { useLayoutEffect, useRef, useState } from 'react';
import { deliveryOccurrenceExample } from '@evidence/acceptance-compiler';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type {
  DeliveryReviewRoute,
  RouteNegativeCase,
} from '@evidence/desktop-contracts/delivery';
import {
  Badge,
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  httpMethodStyle,
} from '@evidence/desktop-ui-kit';
import {
  whatIfRulesForStep,
  zoomableContextForStep,
  type DomainGraph,
  type SensorIssue,
  type StoryScene,
} from '@evidence/model-core';
import { fieldFor } from '@evidence/fulfillment';
import {
  canonicalStepRef,
  ruleRejectionContract,
  type RuleAST,
} from '@evidence/schema';
import { BookOpen, CodeXml, Play } from 'lucide-react';
import {
  ContractFieldList,
  type ContractFieldActions,
} from './engineering/ContractFieldList';
import { CelRuleDetails } from './engineering/CelRuleDetails';
import { FulfillmentPairSection } from './engineering/FulfillmentPairSection';
import { InvariantRulesSection } from './engineering/InvariantRulesSection';
import { revealContractField } from './StoryLensSlot';

export interface StepRouteXRay {
  route: DeliveryReviewRoute;
  selectedForExport: boolean;
}

type StepRule = NonNullable<StoryScene['engineeringXRay']>['rules'][number];

export function StepEngineeringXRay({
  scene,
  flowId = scene.storyId,
  binding,
  graph,
  visible = true,
  inLens = false,
  selectedField: controlledField,
  trace,
  revision,
  diagnostics,
  negativeCases,
  readOnly,
  resolveDebug,
  onOpenDebug,
  onOpenDomain,
  onOpenDiagnostics,
  onOpenDeliveryRoute,
  ...actions
}: ContractFieldActions & {
  scene: Pick<
    StoryScene,
    'storyId' | 'stepId' | 'stepIndex' | 'stepRef' | 'engineeringXRay'
  > &
    Partial<Pick<StoryScene, 'timing' | 'documentCard'>> & {
      activity: {
        workObject: { entityId: string };
        fulfillment?: StoryScene['activity']['fulfillment'];
      };
    };
  flowId?: string | null;
  binding?: StepRouteXRay;
  graph?: DomainGraph;
  visible?: boolean;
  inLens?: boolean;
  selectedField?: string;
  trace?: { field?: string };
  revision?: number;
  diagnostics?: readonly SensorIssue[];
  negativeCases?: readonly RouteNegativeCase[];
  readOnly?: boolean;
  resolveDebug?: (
    intent: ChainStepOpenIntent,
  ) => ChainStepOpenIntent | undefined;
  onOpenDebug?: (intent: ChainStepOpenIntent) => void;
  onOpenDomain?: (contextRef: string) => void;
  onOpenDiagnostics?: () => void;
  onOpenDeliveryRoute?: (routeId: string) => void;
}) {
  const [tab, setTab] = useState('fields');
  const [rulesVisited, setRulesVisited] = useState(false);
  const [localField, setLocalField] = useState<string>();
  const selectedField = actions.onSelectField
    ? controlledField
    : (localField ?? controlledField);
  const fieldsPanel = useRef<HTMLDivElement>(null);
  const previousField = useRef<string>(undefined);
  const traced = useRef<typeof trace>(undefined);
  const revealed = useRef<{ field: string; element: HTMLElement }>(undefined);
  const activeTab = trace ? 'fields' : tab;
  useLayoutEffect(() => {
    const changed = previousField.current !== selectedField;
    const tracing = trace !== undefined && traced.current !== trace;
    previousField.current = selectedField;
    traced.current = trace;
    if (visible && (tracing || (changed && selectedField))) setTab('fields');
  }, [selectedField, trace, visible]);
  useLayoutEffect(() => {
    if (!selectedField) revealed.current = undefined;
    if (!visible || activeTab !== 'fields' || !selectedField) return;
    const field = Array.from(
      fieldsPanel.current?.querySelectorAll<HTMLElement>(
        '[data-story-field]',
      ) ?? [],
    ).find((element) => element.dataset.storyField === selectedField);
    if (!field) return;
    if (
      trace ||
      revealed.current?.field !== selectedField ||
      revealed.current.element !== field
    ) {
      revealed.current = { field: selectedField, element: field };
      revealContractField(field);
    }
  }, [visible, activeTab, selectedField, trace, binding, graph]);

  const { entityId } = scene.activity.workObject;
  const stepRef =
    scene.stepRef ?? canonicalStepRef(scene.storyId, scene.stepId);
  const route = binding?.route;
  const isRead = route?.method === 'GET';
  const hasBody = route ? !isRead && route.method !== 'DELETE' : undefined;
  const boundEntityRef = route?.entityRef ?? entityId;
  const entity = graph?.getEntity(boundEntityRef);
  const fields =
    route?.fields ??
    graph
      ?.attributesOf(entityId)
      .map((attr) => fieldFor(attr, graph, entityId)) ??
    [];
  const inputs =
    hasBody === false ? [] : fields.filter(({ reason }) => reason === 'caller');
  const serverFields = route
    ? [
        ...route.derived,
        ...route.stamped,
        ...route.serviceIds,
        ...route.serviceValues,
      ]
    : fields.filter(({ reason }) => reason !== 'caller');
  const output = isRead
    ? (route.responseFields ?? route.outputFields)
    : undefined;
  const example = route && deliveryOccurrenceExample(route, flowId, stepRef);
  const xray = scene.engineeringXRay;
  const stepEntity = graph?.getEntity(entityId);
  const request =
    stepEntity?.kind === 'fulfillment_request' ? stepEntity : undefined;
  const liveRules =
    graph &&
    new Map(
      [
        ...graph.rulesAffecting(entityId),
        ...(route?.rules.flatMap(({ id }) => {
          const rule = graph.rules().find((item) => item.id === id);
          return rule ? [rule] : [];
        }) ?? []),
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
  const countersFor = (rule: StepRule) =>
    rule.counterexamples?.filter(
      ({ storyId, atStepId }) =>
        storyId === scene.storyId && atStepId === scene.stepId,
    );
  const debugBinding = route && {
    stepRef,
    sequence: scene.stepIndex,
    routeId: route.id,
  };
  const sample =
    debugBinding && resolveDebug?.({ ...debugBinding, mode: 'sample' });
  const positive =
    debugBinding && resolveDebug?.({ ...debugBinding, mode: 'positive' });
  const negativeTargets = new Map<string, ChainStepOpenIntent>();
  if (debugBinding && resolveDebug && onOpenDebug) {
    for (const { id } of negativeCases ?? []) {
      const intent = resolveDebug({
        ...debugBinding,
        mode: 'negative',
        caseId: id,
      });
      if (intent) negativeTargets.set(id, intent);
    }
  }
  const openNegative = (caseId: string) => {
    const intent = negativeTargets.get(caseId);
    if (intent) onOpenDebug?.(intent);
  };
  const forbiddenFields = negativeCases?.filter(
    (item) =>
      item.origin === 'derived' &&
      item.derivation.rule === 'input.forbidden_field',
  );
  const counterexamples = (rule: StepRule) => (
    <RuleCounterexamples
      rule={rule}
      examples={countersFor(rule)}
      cases={negativeCases}
      targets={negativeTargets}
      onOpen={openNegative}
    />
  );
  const renderRule = (rule: RuleAST) =>
    graph && (
      <>
        <CelRuleDetails
          graph={graph}
          entityRef={rule.target?.entityRef ?? entityId}
          rule={rule}
        />
        {counterexamples(rule)}
      </>
    );
  const owningContext =
    stepEntity && 'contextRef' in stepEntity && stepEntity.contextRef
      ? graph?.getEntity(stepEntity.contextRef)
      : undefined;
  const zoom = graph && onOpenDomain && zoomableContextForStep(graph, entityId);
  const context = zoom ? graph?.getEntity(zoom.contextRef) : owningContext;
  const roleLabels = (refs: readonly string[]) =>
    refs.map((id) => graph?.getEntity(id)?.label ?? id).join('、');
  const roles = route
    ? roleLabels(route.allowedPartyRoleRefs) ||
      (route.requiresAuth === false ? '无需角色' : '未声明')
    : '待绑定';
  const panelClass =
    '[grid-area:2/1] min-h-0 min-w-0 overflow-auto overscroll-contain wrap-anywhere data-[state=inactive]:invisible';
  const ruleTargets = new Set(
    rules.flatMap(({ id }) => {
      const target = liveRules?.get(id)?.target;
      return target ? [id, `${target.entityRef}#${target.attribute}`] : [id];
    }),
  );
  const ruleIssues = diagnostics?.filter(
    ({ targetNodeId, negativeCoverage }) =>
      ruleTargets.has(targetNodeId ?? '') ||
      ruleTargets.has(negativeCoverage?.ruleRef ?? ''),
  );
  const confirmations = request && graph?.fulfillmentPair(request.id);
  const results = confirmations
    ? [...confirmations.confirmations, ...confirmations.confirmationRoles]
    : [];
  return (
    <section
      aria-label="工程契约 X 光"
      data-engineering-contract=""
      tabIndex={-1}
      className={cn(
        'text-xs',
        inLens
          ? 'flex h-full min-w-0 flex-col overflow-hidden'
          : 'mx-2.5 mb-2 rounded-md border border-border bg-muted/50 p-2',
      )}
    >
      <header className="flex min-h-6 max-h-12 shrink-0 flex-wrap items-center gap-x-2 overflow-auto overscroll-contain">
        {route ? (
          <>
            <Badge style={httpMethodStyle(route.method)}>{route.method}</Badge>
            <code className="min-w-0 flex-1 wrap-anywhere text-secondary-foreground">
              {route.path}
            </code>
            <Badge
              variant={binding.selectedForExport ? 'outline' : 'warning'}
              className={cn(inLens && binding.selectedForExport && 'sr-only')}
            >
              {binding.selectedForExport ? '已导出契约' : '未纳入导出'}
            </Badge>
          </>
        ) : (
          <span className="text-muted-foreground">待绑定 API 路由</span>
        )}
        <span className="text-muted-foreground tabular-nums">
          {revision === undefined ? '投影版本待确认' : `投影版本 ${revision}`}
        </span>
      </header>
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === 'rules') setRulesVisited(true);
          setTab(value);
        }}
        className={cn(
          'grid min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-1',
          inLens ? 'min-h-0 flex-1' : 'max-h-96',
        )}
      >
        <TabsList
          aria-label="契约内容"
          variant="underline"
          className="w-full gap-2 overflow-x-auto whitespace-nowrap"
        >
          <TabsTrigger value="fields" className="h-8 px-1 text-xs first:ps-0">
            字段来源
          </TabsTrigger>
          <TabsTrigger value="rules" className="h-8 px-1 text-xs first:ps-0">
            业务规则
          </TabsTrigger>
          <TabsTrigger value="access" className="h-8 px-1 text-xs first:ps-0">
            权限与履约
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="fields"
          aria-hidden={activeTab !== 'fields' || undefined}
          inert={activeTab !== 'fields'}
          forceMount
          ref={fieldsPanel}
          data-story-engineering-scroll=""
          className={panelClass}
        >
          {scene.timing?.rawIso && (
            <p
              data-story-field="asOf"
              tabIndex={-1}
              aria-current={selectedField === 'asOf' || undefined}
              className={cn(
                'aria-current:bg-accent',
                inLens && selectedField !== 'asOf' && 'sr-only',
              )}
            >
              演练时点 ·{' '}
              <time dateTime={scene.timing.rawIso}>{scene.timing.rawIso}</time>
            </p>
          )}
          <section aria-label="字段契约与来源锁">
            <ContractFieldList
              {...actions}
              onSelectField={
                actions.onSelectField ??
                ((field) =>
                  setLocalField(selectedField === field ? undefined : field))
              }
              compact={inLens}
              inputs={inputs}
              owned={serverFields}
              output={output}
              outputPrefix={
                route?.responseShape === 'collection' && route.collectionRel
                  ? `_embedded.${route.collectionRel}[].`
                  : undefined
              }
              receipt={
                boundEntityRef === entityId ? scene.documentCard : undefined
              }
              example={example}
              graph={graph}
              entity={entity}
              onViewConcept={
                boundEntityRef === entityId ? actions.onViewConcept : undefined
              }
              subjectInputs={
                isRead
                  ? graph?.channelSubjectInputs(boundEntityRef)
                  : route?.subjectInputs
              }
              selectedField={selectedField}
              readOnly={readOnly || boundEntityRef !== entityId || isRead}
              stepRef={stepRef}
              revision={revision}
            />
          </section>
        </TabsContent>
        <TabsContent
          value="rules"
          aria-hidden={activeTab !== 'rules' || undefined}
          inert={activeTab !== 'rules'}
          forceMount
          data-story-engineering-scroll=""
          className={cn(panelClass, 'space-y-2')}
        >
          {rulesVisited && (
            <>
              {rules.length === 0 && (
                <p className="text-muted-foreground">此步未声明业务规则。</p>
              )}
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
                return (
                  <div
                    key={rule.id}
                    className="space-y-1 rounded-md border border-border bg-surface p-2"
                  >
                    <p className="font-medium">CEL · {rule.label}</p>
                    {!live && rule.description && <p>{rule.description}</p>}
                    {live && graph ? (
                      <CelRuleDetails
                        graph={graph}
                        entityRef={entityId}
                        rule={live}
                      />
                    ) : rule.expression ? (
                      <code className="block whitespace-pre-wrap wrap-anywhere">
                        {rule.expression}
                      </code>
                    ) : null}
                    {counterexamples(rule)}
                  </div>
                );
              })}
              {forbiddenFields?.map((item) => (
                <p
                  key={item.id}
                  className="flex flex-wrap items-center gap-1 text-warning tabular-nums"
                >
                  {item.title} · 预期 HTTP {item.status}
                  {negativeTargets.has(item.id) && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => openNegative(item.id)}
                    >
                      查看负向用例
                    </Button>
                  )}
                </p>
              ))}
              {ruleIssues?.map(({ issueId, message }) => (
                <p key={issueId} className="text-warning">
                  {message}
                </p>
              ))}
            </>
          )}
        </TabsContent>
        <TabsContent
          value="access"
          aria-hidden={activeTab !== 'access' || undefined}
          inert={activeTab !== 'access'}
          forceMount
          data-story-engineering-scroll=""
          className={cn(panelClass, 'space-y-2')}
        >
          {inLens && binding?.selectedForExport && <p>已导出契约</p>}
          <section aria-label="权限与暴露面">
            <dl className="flex flex-wrap gap-x-4 gap-y-1">
              <div>
                <dt className="inline text-muted-foreground">暴露级别：</dt>
                <dd className="inline">
                  {route
                    ? route.exposure === 'external'
                      ? '外部接口'
                      : '内部接口'
                    : '待绑定'}
                </dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">调用角色：</dt>
                <dd className="inline">{roles}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">回调委托角色：</dt>
                <dd className="inline">
                  {route
                    ? roleLabels(route.allowedCallbackRoleRefs ?? []) ||
                      '无回调委托'
                    : '待绑定'}
                </dd>
              </div>
            </dl>
          </section>
          <p className="tabular-nums">
            {hasBody === false
              ? '无请求体'
              : `${route ? '请求入参' : '领域输入候选'} ${graph || route ? inputs.length : (xray?.inputs.length ?? 0)}`}
            {' · '}服务端字段{' '}
            {graph || route ? serverFields.length : (xray?.derived.length ?? 0)}
            {output && ` · 输出 ${output.length}`}
          </p>
          {route &&
            Object.entries(route.parameterEntityRefs).map(([name, ref]) => (
              <p key={name}>
                路径参数 · <code>{name}</code> ·{' '}
                {graph?.getEntity(ref)?.label ?? ref}
              </p>
            ))}
          {route?.pagination && route.pagination.style !== 'none' && (
            <p className="tabular-nums">
              查询参数 · <code>{route.pagination.style}</code> /{' '}
              <code>limit</code> · 默认 {route.pagination.defaultPageSize}，最大{' '}
              {route.pagination.maxPageSize}
            </p>
          )}
          {scene.activity.fulfillment?.requests.map((pair) => (
            <p key={pair.stepIndex} className="tabular-nums">
              {scene.activity.fulfillment?.phase === 'confirmation'
                ? '对应履约请求'
                : '履约请求'}{' '}
              · 第 {pair.stepIndex} 步
              {pair.viaRole && ` · ${pair.viaRole.roleLabel}`}
            </p>
          ))}
          {request && (
            <p>
              对应完成凭证 ·{' '}
              {results.length
                ? results.map(({ label }) => label).join('、')
                : '未声明'}
            </p>
          )}
          {actions.onSelectField && selectedField && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => setTab('fields')}
            >
              返回所选字段
            </Button>
          )}
          {!route && (
            <p role="status">尚无可用路由。可继续核对领域字段和规则。</p>
          )}
          {isRead && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => setTab('fields')}
            >
              查阅输出
            </Button>
          )}
          {context?.category === 'context' && onOpenDomain && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => onOpenDomain(context.id)}
            >
              查看所属聚合：{context.label}
            </Button>
          )}
          {onOpenDebug &&
            negativeCases
              ?.filter(
                (item) =>
                  item.origin === 'derived' &&
                  item.derivation.rule.startsWith('auth.') &&
                  negativeTargets.has(item.id),
              )
              .map((item) => (
                <Button
                  key={item.id}
                  size="xs"
                  variant="outline"
                  onClick={() => openNegative(item.id)}
                >
                  {item.title} · HTTP {item.status}
                </Button>
              ))}
          {onOpenDiagnostics && (
            <Button size="xs" variant="outline" onClick={onOpenDiagnostics}>
              交付诊断
            </Button>
          )}
        </TabsContent>
      </Tabs>
      <footer className="flex min-h-control-xs shrink-0 flex-wrap items-center gap-1">
        <span
          className="min-w-0 grow truncate text-muted-foreground"
          title={roles}
        >
          调用角色 · {roles}
        </span>
        {actions.onBackToReceipt && (
          <Button
            size="xs"
            variant="ghost"
            className="text-primary"
            onClick={() => actions.onBackToReceipt?.(selectedField)}
          >
            <BookOpen aria-hidden="true" className="size-3.5" /> 业务凭证
          </Button>
        )}
        {route && onOpenDeliveryRoute && (
          <Button
            size="xs"
            variant="ghost"
            className="text-primary"
            onClick={() => onOpenDeliveryRoute(route.id)}
          >
            OpenAPI 契约
          </Button>
        )}
        {onOpenDebug && (
          <>
            <Button
              size="xs"
              variant="ghost"
              disabled={!sample}
              className="text-primary"
              onClick={() => sample && onOpenDebug(sample)}
            >
              <CodeXml aria-hidden="true" className="size-3.5" /> 请求与响应
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={!positive}
              className="text-primary"
              onClick={() => positive && onOpenDebug(positive)}
            >
              <Play aria-hidden="true" className="size-3.5" /> 联调此步
            </Button>
          </>
        )}
      </footer>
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
  cases,
  targets,
  onOpen,
}: {
  rule: StepRule;
  examples: RuleAST['counterexamples'];
  cases?: readonly RouteNegativeCase[];
  targets: ReadonlyMap<string, ChainStepOpenIntent>;
  onOpen: (caseId: string) => void;
}) {
  const rejection = ruleRejectionContract(rule.kind);
  return examples?.map((example) => {
    const available = cases?.find(
      (item) =>
        item.origin === 'rule_counterexample' &&
        item.counterexample.ruleRef === rule.id &&
        item.counterexample.counterexampleId === example.id,
    );
    return (
      <div key={example.id} className="text-warning">
        <p>
          反例 · {example.title}
          {rejection && ` · HTTP ${rejection.status}`}
        </p>
        {example.inputs && (
          <code className="wrap-anywhere">
            {JSON.stringify(example.inputs)}
          </code>
        )}
        {available && targets.has(available.id) && (
          <Button
            size="xs"
            variant="outline"
            onClick={() => onOpen(available.id)}
          >
            查看负向用例
          </Button>
        )}
      </div>
    );
  });
}
