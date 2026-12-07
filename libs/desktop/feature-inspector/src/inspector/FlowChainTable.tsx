import { Fragment, useEffect, useRef, useState } from 'react';
import { Badge, Button, cn } from '@evidence-poc/desktop-ui-kit';
import type { HypermediaFormat } from '@evidence-poc/evidence-api/delivery';
import {
  RELATIONSHIP_FLOW_LABELS,
  TERMINAL_REMEDY_LABELS,
  type AttributeAST,
} from '@evidence-poc/evidence-schema';
import type {
  EntityApiView,
  PostReadItem,
  RouteAffordance,
} from './resolveEntityApiView';
import {
  DisclosureRow,
  FullRow,
  JsonExample,
  RouteTable,
  SpecRow,
  StageHeader,
  routeButton,
  specColumns,
} from './RouteTable';

const flowColumns = specColumns(['归属', '字段 / 入口', '样例值 / 规则']);

function FieldName({
  field,
  markRequired = false,
}: {
  field: Pick<AttributeAST, 'name' | 'label' | 'required'>;
  markRequired?: boolean;
}) {
  return (
    <>
      <code>
        {field.name}
        {markRequired && field.required && <span aria-label="必填">*</span>}
      </code>
      {field.label !== field.name && (
        <div className="text-muted-foreground">{field.label}</div>
      )}
    </>
  );
}

function NextHopRow({ edge }: { edge: RouteAffordance }) {
  const branch = edge.affordance?.breachBranch;
  const method = edge.affordance ? 'POST' : 'GET';
  const label =
    branch?.kind === 'escalation'
      ? TERMINAL_REMEDY_LABELS[branch.remedyKind]
      : branch
        ? RELATIONSHIP_FLOW_LABELS[branch.kind]
        : method === 'POST'
          ? '待履约'
          : '查询';
  return (
    <SpecRow
      owner={label}
      variant={branch ? 'warning' : method === 'POST' ? 'success' : 'outline'}
      field={<code>{edge.rel}</code>}
      rule={
        <>
          <code>
            {method} {edge.href}
          </code>
          {branch?.condition && <div>{branch.condition}</div>}
        </>
      }
    />
  );
}

function PostReadRows({
  read,
  first,
  json,
}: {
  read: PostReadItem;
  first: boolean;
  json: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { route, outputSummary, affordances, sampleJson } = read;
  const canExpand = outputSummary.length > 3;
  const visibleFields =
    canExpand && !expanded ? outputSummary.slice(0, 1) : outputSummary;
  return (
    <>
      <StageHeader title={first ? '③ 结果回查' : undefined} route={route} />
      {json ? (
        <FullRow>
          <JsonExample
            label={`Response · ${route.entityLabel}`}
            body={sampleJson}
          />
        </FullRow>
      ) : (
        <>
          {visibleFields.map((field) => (
            <SpecRow
              key={field.name}
              owner="读模型"
              field={<FieldName field={field} />}
              sample={field.sampleValue}
            />
          ))}
          {canExpand && (
            <DisclosureRow
              open={expanded}
              onToggle={() => setExpanded(!expanded)}
            >
              {expanded
                ? '收起读模型字段'
                : `展开全部 ${outputSummary.length} 个字段`}
            </DisclosureRow>
          )}
          {affordances.map((edge) => (
            <NextHopRow key={edge.id} edge={edge} />
          ))}
          {outputSummary.length === 0 && affordances.length === 0 && (
            <FullRow className="text-muted-foreground">无读模型字段</FullRow>
          )}
        </>
      )}
    </>
  );
}

const processLabels = {
  generated: '生成',
  derived: '派生',
  stamped: '打点',
};

export function FlowChainTable({
  view,
  json,
  hypermediaFormat,
  onSelectNode,
  entityAttributes = [],
  selectedAttribute,
}: {
  view: Extract<EntityApiView, { kind: 'flow_chain' }>;
  json: boolean;
  hypermediaFormat: HypermediaFormat;
  onSelectNode?: (entityRef: string) => void;
  entityAttributes?: readonly AttributeAST[];
  selectedAttribute?: string | null;
}) {
  const { preReads, preHandoff, write, postHandoff, postReads } = view;
  const forms = hypermediaFormat === 'hal-forms';
  const consumedUpstream = preReads.some(
    ({ consumedOutputs }) => consumedOutputs.length > 0,
  );
  const projectedNames = new Set([
    ...write.inputs.map((field) => field.name),
    ...write.process.map(({ field }) => field.name),
  ]);
  const unprojected = entityAttributes.filter(
    (attribute) => !projectedNames.has(attribute.name),
  );
  const [disclosure, setDisclosure] = useState<{
    selection: typeof selectedAttribute;
    open: boolean;
  }>();
  const showUnprojected =
    disclosure && disclosure.selection === selectedAttribute
      ? disclosure.open
      : unprojected.some((attribute) => attribute.name === selectedAttribute);
  const selectedRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    selectedRow.current?.scrollIntoView?.({ block: 'nearest' });
  }, [json, selectedAttribute, showUnprojected]);
  const attributeRow = (name: string) => ({
    attributeName: name,
    selectedRow: name === selectedAttribute ? selectedRow : undefined,
  });

  return (
    <RouteTable
      columns={flowColumns}
      label="接口调用链"
      showHeaders={!json}
      spec
    >
      <tbody>
        {preReads.length === 0 && (
          <>
            <StageHeader title="① 前置读取" />
            <FullRow className="text-muted-foreground">无前置读取端点</FullRow>
          </>
        )}
        {preReads.map(
          ({ route, consumedOutputs, entryPoints, sampleJson }, index) => (
            <Fragment key={route.id}>
              <StageHeader
                title={index === 0 ? '① 前置读取' : undefined}
                route={route}
                action={
                  onSelectNode ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className={routeButton}
                      onClick={() => onSelectNode(route.entityRef)}
                    >
                      {route.entityLabel} ↗
                    </Button>
                  ) : (
                    route.entityLabel
                  )
                }
              />
              {json ? (
                <FullRow>
                  <JsonExample
                    label={`Response · ${route.entityLabel}`}
                    body={sampleJson}
                  />
                </FullRow>
              ) : (
                <>
                  {consumedOutputs.map((field) => (
                    <SpecRow
                      key={field.name}
                      owner="上游输出"
                      field={<FieldName field={field} />}
                      sample={field.sampleValue}
                    />
                  ))}
                  {entryPoints.map((entry) => (
                    <SpecRow
                      key={entry}
                      owner="写入入口"
                      variant="info"
                      field={<code>{entry}</code>}
                      rule={forms ? 'HAL-FORMS' : 'HAL'}
                    />
                  ))}
                </>
              )}
            </Fragment>
          ),
        )}
        {preHandoff && (
          <FullRow className="border-s-2 border-s-dev-border bg-dev-subtle">
            <code>{forms ? preHandoff.halFormsText : preHandoff.halText}</code>
            {preHandoff.gateRoles.length > 0 && (
              <p>门禁 · {preHandoff.gateRoles.join('、')}</p>
            )}
            {consumedUpstream && <p>派生引用字段无需由客户端回传</p>}
          </FullRow>
        )}
      </tbody>
      <tbody>
        <StageHeader
          title={`② 核心提交${write.isActiveStep ? ' · 本步写入' : ''}`}
          route={write.route}
          highlighted={json}
          action={
            json && write.exampleStatus === write.expectedStatus ? (
              write.isAsyncAccepted && <Badge variant="info">异步受理</Badge>
            ) : (
              <Badge variant="info">
                {write.expectedStatus}
                {write.isAsyncAccepted && ' 异步受理'}
              </Badge>
            )
          }
        />
        {json ? (
          <FullRow>
            <div className="flex flex-col gap-2">
              <JsonExample label="Request Body" body={write.requestExample} />
              <JsonExample
                label={`Response${write.exampleStatus === undefined ? '' : ` · ${write.exampleStatus}`}`}
                body={write.responseExample}
              />
            </div>
          </FullRow>
        ) : (
          <>
            {write.pathInputs.map(
              ({ name, entityRef, entityLabel, sampleValue }) => {
                const pathName = (
                  <code>
                    {`{${name}}`}
                    <span aria-label="必填">*</span>
                  </code>
                );
                return (
                  <SpecRow
                    key={name}
                    owner="路径定位"
                    variant="warning"
                    sample={sampleValue}
                    field={
                      <>
                        {onSelectNode ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            className={cn(
                              routeButton,
                              'px-0 text-left text-foreground',
                            )}
                            aria-label={`{${name}} · ${entityLabel}`}
                            onClick={() => onSelectNode(entityRef)}
                          >
                            {pathName}
                          </Button>
                        ) : (
                          pathName
                        )}
                        <div className="text-muted-foreground">
                          {entityLabel}
                        </div>
                      </>
                    }
                  />
                );
              },
            )}
            {write.inputs.length === 0 && (
              <FullRow className="text-muted-foreground">无入参字段</FullRow>
            )}
            {write.inputs.map((field) => (
              <SpecRow
                key={field.name}
                owner="提交"
                variant="info"
                field={<FieldName field={field} markRequired />}
                sample={field.sampleValue}
                {...attributeRow(field.name)}
              />
            ))}
            {write.process.map(({ field, kind, expression }) => (
              <SpecRow
                key={field.name}
                owner={processLabels[kind]}
                variant="secondary"
                field={<FieldName field={field} />}
                sample={field.sampleValue}
                rule={
                  expression ? (
                    <code>CEL: {expression}</code>
                  ) : (
                    `服务端${processLabels[kind]}`
                  )
                }
                {...attributeRow(field.name)}
              />
            ))}
            {write.transitions.map(
              ({ ruleId, requestLabel, expression, nextState }) => (
                <SpecRow
                  key={ruleId}
                  owner="状态跃迁"
                  variant="secondary"
                  field={
                    nextState === 'breached'
                      ? `判定《${requestLabel}》违约`
                      : `闭合《${requestLabel}》`
                  }
                  rule={
                    <>
                      <Badge
                        variant={
                          nextState === 'breached' ? 'warning' : 'success'
                        }
                        className="max-w-full whitespace-normal"
                      >
                        <code>open → {nextState}</code>
                      </Badge>
                      <div>
                        <code>{expression}</code>
                      </div>
                    </>
                  }
                />
              ),
            )}
            {postHandoff && (
              <SpecRow
                owner="响应"
                field={
                  <code>
                    {write.expectedStatus === 201 || write.isAsyncAccepted
                      ? 'Location + _links.self'
                      : '_links.self'}
                  </code>
                }
              />
            )}
            {write.outputs.map((field) => (
              <SpecRow
                key={field.name}
                owner="响应"
                field={<FieldName field={field} />}
                sample={field.sampleValue}
              />
            ))}
            {unprojected.length > 0 && (
              <DisclosureRow
                open={showUnprojected}
                onToggle={() =>
                  setDisclosure({
                    selection: selectedAttribute,
                    open: !showUnprojected,
                  })
                }
              >
                {showUnprojected
                  ? '收起未投影模型字段'
                  : `另有 ${unprojected.length} 个未投影模型字段`}
              </DisclosureRow>
            )}
            {showUnprojected &&
              unprojected.map((attribute) => (
                <SpecRow
                  key={attribute.name}
                  owner="未投影"
                  field={<FieldName field={attribute} markRequired />}
                  rule={attribute.meaning}
                  {...attributeRow(attribute.name)}
                />
              ))}
          </>
        )}
        {postHandoff && <FullRow className="bg-muted">↳ {postHandoff}</FullRow>}
      </tbody>
      <tbody>
        {postReads.length === 0 && (
          <>
            <StageHeader title="③ 结果回查" />
            <FullRow className="text-muted-foreground">无结果回查端点</FullRow>
          </>
        )}
        {postReads.map((read, index) => (
          <PostReadRows
            key={read.route.id}
            read={read}
            first={index === 0}
            json={json}
          />
        ))}
      </tbody>
    </RouteTable>
  );
}
