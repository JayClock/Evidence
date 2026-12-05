import { useId, useState, type ReactNode } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import {
  Badge,
  Button,
  Card,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import type { HypermediaFormat } from '@evidence-poc/evidence-api/delivery';
import {
  RELATIONSHIP_FLOW_LABELS,
  TERMINAL_REMEDY_LABELS,
} from '@evidence-poc/evidence-schema';
import type {
  EntityApiView,
  IoFieldChip,
  RouteAffordance,
} from './resolveEntityApiView';

interface EntityRoutesSectionProps {
  view: EntityApiView;
  hypermediaFormat: HypermediaFormat;
  routesStale?: boolean;
  onSelectNode?: (entityRef: string) => void;
  onFocusAttribute?: (name: string) => void;
  onOpenDelivery?: () => void;
}

const tableFrame = 'overflow-hidden rounded-md border border-border bg-surface';
const tableLayout = 'w-full table-fixed border-collapse text-xs';
const cell = 'px-2 py-1.5 align-top wrap-anywhere';

function TableHead({ labels }: { labels: readonly string[] }) {
  return (
    <thead className="bg-background text-muted-foreground">
      <tr>
        {labels.map((label) => (
          <th
            key={label}
            scope="col"
            className={cn(cell, 'text-left font-medium')}
          >
            {label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function routeOrder(route: DeliveryCandidateRoute) {
  if (route.method === 'POST') return 2;
  return route.responseShape === 'collection' ? 0 : 1;
}

function EndpointTable({
  routes,
}: {
  routes: readonly DeliveryCandidateRoute[];
}) {
  return (
    <div className={tableFrame}>
      <table className={tableLayout}>
        <colgroup>
          <col className="w-[18%]" />
          <col className="w-[56%]" />
          <col className="w-[26%]" />
        </colgroup>
        <TableHead labels={['方式', '路径', '角色 / 导出']} />
        <tbody>
          {routes
            .toSorted((left, right) => routeOrder(left) - routeOrder(right))
            .map((route) => (
              <tr
                key={route.id}
                className={cn(
                  'border-t border-border',
                  !route.selected && 'text-muted-foreground',
                )}
              >
                <td className={cell}>
                  <Badge variant={route.method === 'POST' ? 'info' : 'outline'}>
                    {route.method}
                  </Badge>
                </td>
                <td className={cell}>
                  <code>{route.path}</code>
                </td>
                <td className={cell}>
                  <div className="flex flex-col items-start gap-0.5">
                    <span>
                      {route.method === 'POST'
                        ? '创建 · 写入'
                        : route.responseShape === 'collection'
                          ? '主查询 · 列表'
                          : '详情 · 单条'}
                    </span>
                    {route.allowedRoleLabels.length > 0 && (
                      <span className="text-muted-foreground">
                        {route.allowedRoleLabels.join('、')}
                      </span>
                    )}
                    {!route.selected && <Badge variant="outline">未导出</Badge>}
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function RouteLine({ route }: { route: DeliveryCandidateRoute }) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-start gap-1.5',
        !route.selected && 'text-muted-foreground',
      )}
    >
      <Badge variant={route.method === 'POST' ? 'info' : 'outline'}>
        {route.method}
      </Badge>
      <code className="min-w-0 flex-1 py-0.5 wrap-anywhere">{route.path}</code>
      {!route.selected && <Badge variant="outline">未导出</Badge>}
    </div>
  );
}

function AdditionalReads({
  routes,
}: {
  routes: readonly DeliveryCandidateRoute[];
}) {
  if (routes.length === 0) return null;
  return (
    <details>
      <summary className="min-h-6 cursor-pointer rounded py-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        另有 {routes.length} 条可选查询端点
      </summary>
      <EndpointTable routes={routes} />
    </details>
  );
}

function JsonExample({ label, body }: { label: string; body: unknown }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-medium text-secondary-foreground">{label}</p>
      {body === undefined ? (
        <p className="text-muted-foreground">暂无样例报文</p>
      ) : (
        <pre
          role="region"
          aria-label={label}
          tabIndex={0}
          className="max-h-48 overflow-auto overscroll-contain rounded bg-code-surface p-2 text-[11px] wrap-anywhere whitespace-pre-wrap text-code-foreground"
        >
          <code>{JSON.stringify(body, null, 2)}</code>
        </pre>
      )}
    </div>
  );
}

function FieldChip({
  field,
  markRequired,
  onFocusAttribute,
}: {
  field: IoFieldChip;
  markRequired?: boolean;
  onFocusAttribute?: (name: string) => void;
}) {
  const sample = JSON.stringify(field.sampleValue);
  const content = (
    <code className="min-w-0 wrap-anywhere">
      {field.name}
      {markRequired && field.required && <span aria-label="必填">*</span>}
      {sample !== undefined && `: ${sample}`}
    </code>
  );
  return onFocusAttribute ? (
    <Button
      type="button"
      size="xs"
      className="h-auto min-h-6 max-w-full justify-start rounded-full text-left whitespace-normal"
      onClick={() => onFocusAttribute(field.name)}
    >
      {content}
    </Button>
  ) : (
    <Badge variant="outline" className="max-w-full whitespace-normal">
      {content}
    </Badge>
  );
}

function IoSlot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-s-2 border-border ps-2">
      <p className="font-medium text-secondary-foreground">{label}</p>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {children}
      </div>
    </div>
  );
}

function NextHop({ edge }: { edge: RouteAffordance }) {
  const branch = edge.breachBranch;
  const label =
    branch?.kind === 'escalation'
      ? TERMINAL_REMEDY_LABELS[branch.remedyKind]
      : branch && RELATIONSHIP_FLOW_LABELS[branch.kind];
  return (
    <Badge
      variant={
        branch ? 'warning' : edge.method === 'POST' ? 'success' : 'outline'
      }
      className="max-w-full flex-wrap whitespace-normal"
    >
      <code className="wrap-anywhere">{edge.rel}</code>
      {label && (
        <span className="wrap-anywhere">
          {label}
          {branch?.condition && ` · ${branch.condition}`}
        </span>
      )}
    </Badge>
  );
}

const stageClass =
  'flex min-w-0 flex-col gap-2 rounded-md border border-border bg-surface p-2';

function FlowChain({
  view,
  json,
  hypermediaFormat,
  onSelectNode,
  onFocusAttribute,
}: Pick<
  EntityRoutesSectionProps,
  'hypermediaFormat' | 'onSelectNode' | 'onFocusAttribute'
> & {
  view: Extract<EntityApiView, { kind: 'flow_chain' }>;
  json: boolean;
}) {
  const { preReads, preHandoff, write, postHandoff, postReads } = view;
  const forms = hypermediaFormat === 'hal-forms';
  const consumedUpstream = preReads.some(
    ({ consumedOutputs }) => consumedOutputs.length > 0,
  );
  return (
    <>
      <div className={stageClass}>
        <h4 className="font-semibold">① 前置读取</h4>
        {preReads.length === 0 && (
          <p className="text-muted-foreground">无前置读取端点</p>
        )}
        {preReads.map(({ route, entryPoints, consumedOutputs, sampleJson }) => (
          <div key={route.id} className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-1.5">
              <RouteLine route={route} />
              {onSelectNode ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-auto min-h-6 max-w-full wrap-anywhere whitespace-normal"
                  onClick={() => onSelectNode(route.entityRef)}
                >
                  {route.entityLabel} ↗
                </Button>
              ) : (
                <span className="wrap-anywhere">{route.entityLabel}</span>
              )}
            </div>
            {json ? (
              <JsonExample
                label={`Response · ${route.entityLabel}`}
                body={sampleJson}
              />
            ) : (
              (entryPoints.length > 0 || consumedOutputs.length > 0) && (
                <IoSlot label="OUT · 被本步消费">
                  {consumedOutputs.map((field) => (
                    <FieldChip key={field.name} field={field} />
                  ))}
                  {entryPoints.map((entry) => (
                    <Badge
                      key={entry}
                      variant="info"
                      className="max-w-full whitespace-normal"
                    >
                      <code className="wrap-anywhere">{entry}</code>
                    </Badge>
                  ))}
                </IoSlot>
              )
            )}
          </div>
        ))}
      </div>
      {preHandoff && (
        <div className="rounded bg-muted px-2 py-1.5 wrap-anywhere">
          <code>{forms ? preHandoff.halFormsText : preHandoff.halText}</code>
          {preHandoff.gateRoles.length > 0 && (
            <p>门禁 · {preHandoff.gateRoles.join('、')}</p>
          )}
          {consumedUpstream && <p>派生引用字段无需由客户端回传</p>}
        </div>
      )}
      <div className={cn(stageClass, 'border-info-border bg-info-subtle')}>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h4 className="font-semibold">
            ② 核心提交{write.isActiveStep && ' · 本步写入'}
          </h4>
          <Badge variant="info">
            {write.expectedStatus}
            {write.isAsyncAccepted && ' 异步受理'}
          </Badge>
        </div>
        <RouteLine route={write.route} />
        {write.pathInputs.length > 0 && (
          <IoSlot label="IN · 路径定位">
            {write.pathInputs.map(
              ({ name, entityRef, entityLabel, sampleValue }) => {
                const content = (
                  <>
                    <code className="wrap-anywhere">
                      {`{${name}}`}
                      {sampleValue !== undefined &&
                        `: ${JSON.stringify(sampleValue)}`}
                    </code>
                    <span className="wrap-anywhere">{entityLabel}</span>
                  </>
                );
                return onSelectNode ? (
                  <Button
                    key={name}
                    type="button"
                    size="xs"
                    className="h-auto min-h-6 min-w-6 max-w-full flex-wrap justify-start rounded-full text-left whitespace-normal"
                    onClick={() => onSelectNode(entityRef)}
                  >
                    {content}
                  </Button>
                ) : (
                  <Badge
                    key={name}
                    variant="outline"
                    className="max-w-full flex-wrap whitespace-normal"
                  >
                    {content}
                  </Badge>
                );
              },
            )}
          </IoSlot>
        )}
        {json ? (
          <>
            <JsonExample label="Request Body" body={write.requestExample} />
            <JsonExample
              label={`Response${write.exampleStatus === undefined ? '' : ` · ${write.exampleStatus}`}`}
              body={write.responseExample}
            />
          </>
        ) : (
          <>
            {onFocusAttribute &&
              (write.inputs.length > 0 || write.process.length > 0) && (
                <p className="text-muted-foreground">点击字段定位清单 ↓</p>
              )}
            <IoSlot
              label={`IN · 调用方提交${forms ? '（_templates 声明）' : ''}`}
            >
              {write.inputs.length === 0 && (
                <span className="text-muted-foreground">无入参字段</span>
              )}
              {write.inputs.map((field) => (
                <FieldChip
                  key={field.name}
                  field={field}
                  markRequired
                  onFocusAttribute={onFocusAttribute}
                />
              ))}
            </IoSlot>
            <IoSlot label="⚙ 服务端加工">
              {write.process.length === 0 && write.transitions.length === 0 && (
                <span className="text-muted-foreground">
                  无生成、派生、打点或状态跃迁
                </span>
              )}
              {write.process.map(({ field, kind, expression }) => (
                <div
                  key={field.name}
                  className="flex w-full flex-wrap items-center gap-1.5"
                >
                  <FieldChip
                    field={field}
                    onFocusAttribute={onFocusAttribute}
                  />
                  {expression ? (
                    <code className="wrap-anywhere">{expression}</code>
                  ) : (
                    <span className="text-muted-foreground">
                      {
                        {
                          stamped: '服务端打点',
                          derived: '派生字段',
                          generated: '服务端生成',
                        }[kind]
                      }
                    </span>
                  )}
                </div>
              ))}
              {write.transitions.map(
                ({ ruleId, requestLabel, expression, nextState }) => (
                  <div
                    key={ruleId}
                    className="flex w-full flex-col gap-1 wrap-anywhere"
                  >
                    <span>
                      {nextState === 'breached'
                        ? `判定《${requestLabel}》违约：`
                        : `闭合《${requestLabel}》：`}
                      <code>open → {nextState}</code>
                    </span>
                    <code>{expression}</code>
                  </div>
                ),
              )}
            </IoSlot>
            <IoSlot label={`OUT · 响应 ${write.expectedStatus}`}>
              {postHandoff && (
                <code>
                  {write.expectedStatus === 201 || write.isAsyncAccepted
                    ? 'Location + _links.self'
                    : '_links.self'}
                </code>
              )}
              {write.outputs.map((field) => (
                <FieldChip key={field.name} field={field} />
              ))}
            </IoSlot>
          </>
        )}
      </div>
      {postHandoff && (
        <p className="rounded bg-muted px-2 py-1.5 wrap-anywhere">
          ↳ {postHandoff}
        </p>
      )}
      <div className={stageClass}>
        <h4 className="font-semibold">③ 结果回查</h4>
        {postReads.length === 0 && (
          <p className="text-muted-foreground">无结果回查端点</p>
        )}
        {postReads.map(({ route, outputSummary, affordances, sampleJson }) => (
          <div key={route.id} className="flex min-w-0 flex-col gap-1.5">
            <RouteLine route={route} />
            {json ? (
              <JsonExample
                label={`Response · ${route.entityLabel}`}
                body={sampleJson}
              />
            ) : (
              <>
                {outputSummary.length > 0 && (
                  <IoSlot label="OUT · 读模型字段">
                    {outputSummary.map((field) => (
                      <FieldChip key={field.name} field={field} />
                    ))}
                  </IoSlot>
                )}
                {affordances.length > 0 && (
                  <IoSlot label="动态下一跳">
                    {affordances.map((edge) => (
                      <NextHop
                        key={`${edge.rel}:${edge.toRouteId}`}
                        edge={edge}
                      />
                    ))}
                  </IoSlot>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export function EntityRoutesSection({
  view,
  hypermediaFormat,
  routesStale,
  onSelectNode,
  onFocusAttribute,
  onOpenDelivery,
}: EntityRoutesSectionProps) {
  const titleId = useId();
  const [mode, setMode] = useState('structure');
  if (view.kind === 'none') return null;
  const flowChain = view.kind === 'flow_chain';
  return (
    <Card asChild className="flex shrink-0 flex-col gap-2 bg-background p-2.5">
      <section aria-labelledby={titleId}>
        <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 id={titleId} className="font-semibold">
              {flowChain ? '完成本业务所需接口' : '对象投影接口'}
            </h3>
            {flowChain && (
              <Badge variant="info">
                {hypermediaFormat === 'hal' ? 'HAL' : 'HAL-FORMS'}
              </Badge>
            )}
            {routesStale && <Badge variant="warning">API 待刷新</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {flowChain && (
              <ToggleGroup
                type="single"
                aria-label="接口样例视图"
                value={mode}
                onValueChange={(value) => {
                  if (value) setMode(value);
                }}
              >
                <ToggleGroupItem value="structure">结构</ToggleGroupItem>
                <ToggleGroupItem value="json">JSON</ToggleGroupItem>
              </ToggleGroup>
            )}
            {onOpenDelivery && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onOpenDelivery}
              >
                契约详情 →
              </Button>
            )}
          </div>
        </header>
        {flowChain ? (
          <>
            <FlowChain
              view={view}
              json={mode === 'json'}
              hypermediaFormat={hypermediaFormat}
              onSelectNode={onSelectNode}
              onFocusAttribute={onFocusAttribute}
            />
            <AdditionalReads routes={view.extraReads} />
          </>
        ) : (
          <EndpointTable routes={[view.primary, ...view.secondaryReads]} />
        )}
      </section>
    </Card>
  );
}
