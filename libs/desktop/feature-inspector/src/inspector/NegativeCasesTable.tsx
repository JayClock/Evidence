import { Fragment, useState, type ReactNode } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import {
  groupRouteNegativeCases,
  negativeErrorCode,
  type RouteNegativeCase,
} from '@evidence-poc/desktop-feature-delivery';
import {
  Badge,
  Button,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import { canonicalStepRef } from '@evidence-poc/evidence-schema';
import { buildNegativeSpecRows } from './negativeSpecRows';
import {
  FullRow,
  JsonExample,
  RouteTable,
  SpecRow,
  StageHeader,
  routeButton,
  specColumns,
} from './RouteTable';

interface RouteChecks {
  route: DeliveryCandidateRoute;
  cases: readonly RouteNegativeCase[];
}

type CaseRow = [RouteNegativeCase, ...RouteNegativeCase[]];

const columns = specColumns(['来源', '场景', '错误码']);
const detailColumns = specColumns(['类别', '字段', '值 / 规则']);

const originLabel = (item: RouteNegativeCase) =>
  item.origin === 'authored' ? '业务反例' : '自动派生';
const originVariant = (item: RouteNegativeCase) =>
  item.origin === 'authored' ? 'warning' : 'info';

function tableCases(items: readonly RouteNegativeCase[]) {
  const missingByCode = new Map<string, CaseRow>();
  const rows: CaseRow[] = [];
  for (const item of items) {
    if (
      item.origin === 'derived' &&
      item.derivation.rule === 'input.missing_required'
    ) {
      const code = negativeErrorCode(item);
      if (code) {
        const missing = missingByCode.get(code);
        if (missing) {
          missing.push(item);
          continue;
        }
        const row: CaseRow = [item];
        missingByCode.set(code, row);
        rows.push(row);
        continue;
      }
    }
    rows.push([item]);
  }
  return rows;
}

function detailRows(
  [first, ...others]: CaseRow,
  route: DeliveryCandidateRoute,
) {
  const successful = route.examples.filter(
    ({ expectedStatus }) => expectedStatus >= 200 && expectedStatus < 300,
  );
  const rows = (item: RouteNegativeCase) => {
    const baseline =
      item.origin === 'derived'
        ? successful.find(
            ({ storyId, stepId }) =>
              canonicalStepRef(storyId, stepId) ===
              item.derivation.sourceStepRef,
          )
        : successful[0];
    return buildNegativeSpecRows(
      item,
      baseline?.requestBody,
      route.allowedRoleLabels,
    );
  };
  const specs = rows(first);
  if (others.length === 0) return specs;

  // Only the missing fields vary between the merged representatives.
  const mutations = new Map(
    specs
      .filter(({ label }) => label === '入参变异')
      .map((row) => [row.field, row]),
  );
  for (const item of others)
    for (const mutation of rows(item).filter(
      ({ label }) => label === '入参变异',
    ))
      mutations.set(mutation.field, mutation);
  return [
    ...specs.filter(({ label }) => label === '调用身份'),
    ...mutations.values(),
    ...specs.filter(
      ({ label }) => label !== '调用身份' && label !== '入参变异',
    ),
  ];
}

function ExpandedCase({
  items,
  route,
  onShowJson,
}: {
  items: CaseRow;
  route: DeliveryCandidateRoute;
  onShowJson: () => void;
}) {
  const [item] = items;
  const authored = item.origin === 'authored';
  return (
    <FullRow
      className={cn(
        'border-s-[3px] bg-background',
        authored ? 'border-s-warning' : 'border-s-dev-border',
      )}
    >
      <div className="flex flex-col gap-1.5">
        <p className="text-muted-foreground">
          ↳ 分叉自 · ② 核心提交
          {authored && item.forkAnchor ? ` · ${item.forkAnchor}` : ''}
        </p>
        {authored && item.narration && item.narration !== item.title && (
          <p className="whitespace-pre-wrap">{item.narration}</p>
        )}
        <RouteTable
          label="用例校验明细"
          columns={detailColumns}
          showHeaders={false}
        >
          <tbody>
            {detailRows(items, route).map(({ label, field, value, note }) => (
              <SpecRow
                key={`${label}:${field ?? ''}`}
                owner={label}
                field={field && <code>{field}</code>}
                value={value}
                rule={note}
              />
            ))}
          </tbody>
        </RouteTable>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="self-start px-1 text-primary"
          onClick={onShowJson}
        >
          查看完整 JSON 报文 →
        </Button>
      </div>
    </FullRow>
  );
}

function JsonCase({ item }: { item: RouteNegativeCase }) {
  const assertions = item.origin === 'authored' && item.assertions;
  return (
    <FullRow>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={originVariant(item)}>{originLabel(item)}</Badge>
          <h5 className="font-medium">{item.title}</h5>
          {item.actingRoleLabel && (
            <span className="text-muted-foreground">
              模拟：{item.actingRoleLabel}
            </span>
          )}
        </div>
        <JsonExample label="Request Body" body={item.requestBody} />
        {item.responseBody === undefined &&
        assertions &&
        Object.keys(assertions).length ? (
          <JsonExample label="拒收响应断言" body={assertions} />
        ) : (
          <JsonExample label="预期 ErrorResponse" body={item.responseBody} />
        )}
      </div>
    </FullRow>
  );
}

export function NegativeCasesTable({
  checks,
  preferredRouteId,
  json,
  viewToggle,
  onShowJson,
}: {
  checks: readonly RouteChecks[];
  preferredRouteId: string;
  json: boolean;
  viewToggle: ReactNode;
  onShowJson: () => void;
}) {
  const [routeId, setRouteId] = useState(preferredRouteId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const active = checks.find(({ route }) => route.id === routeId) ?? checks[0];
  if (!active) return null;
  const groups = groupRouteNegativeCases(active.cases);
  const filter = groups.some(({ status }) => String(status) === statusFilter)
    ? statusFilter
    : 'all';
  return (
    <div className="flex flex-col gap-1.5">
      {checks.length > 1 ? (
        <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
          <span className="shrink-0" aria-hidden="true">
            写入端点
          </span>
          <SelectField
            aria-label="写入端点"
            className="min-w-0 font-mono"
            size="xs"
            value={active.route.id}
            onValueChange={(value) => {
              setRouteId(value);
              setStatusFilter('all');
              setExpandedId(null);
            }}
          >
            {checks.map(({ route }) => (
              <SelectItem
                key={route.id}
                value={route.id}
                className="max-w-[min(28rem,80vw)] font-mono wrap-anywhere"
              >
                {route.method} {route.path}
              </SelectItem>
            ))}
          </SelectField>
        </div>
      ) : (
        <code className="wrap-anywhere text-muted-foreground">
          {active.route.method} {active.route.path}
        </code>
      )}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <ToggleGroup
          type="single"
          aria-label="筛选负向用例状态码"
          value={filter}
          onValueChange={(value) => {
            if (!value) return;
            setStatusFilter(value);
            setExpandedId(null);
          }}
          className="flex-wrap"
        >
          <ToggleGroupItem value="all">
            全部 {active.cases.length}
          </ToggleGroupItem>
          {groups.map(({ status, items }) => (
            <ToggleGroupItem key={status} value={String(status)}>
              {status}·{items.length}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {viewToggle}
      </div>
      <RouteTable label="负向用例" columns={columns} showHeaders={!json} spec>
        {groups
          .filter(({ status }) => filter === 'all' || String(status) === filter)
          .map(({ status, label, items }) => (
            <tbody key={status}>
              <StageHeader
                title={label}
                action={<Badge variant="outline">{items.length} 条</Badge>}
                highlighted={json}
              />
              {json
                ? items.map((item) => <JsonCase key={item.id} item={item} />)
                : tableCases(items).map((row) => {
                    const [item] = row;
                    const open = item.id === expandedId;
                    const title =
                      row.length === 1
                        ? item.title
                        : `缺失必填字段 · ${new Set(row.map((member) => member.origin === 'derived' && member.derivation.distinguishingKey)).size} 项`;
                    return (
                      <Fragment key={item.id}>
                        <SpecRow
                          owner={originLabel(item)}
                          variant={originVariant(item)}
                          className={cn(
                            'relative hover:bg-accent',
                            open && 'bg-accent',
                          )}
                          field={
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              aria-expanded={open}
                              onClick={() =>
                                setExpandedId(open ? null : item.id)
                              }
                              className={cn(
                                routeButton,
                                "justify-start px-0 text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-ring",
                              )}
                            >
                              {title}{' '}
                              <span aria-hidden="true">{open ? '▴' : '▾'}</span>
                            </Button>
                          }
                          value={<code>{negativeErrorCode(item) ?? '—'}</code>}
                        />
                        {open && (
                          <ExpandedCase
                            items={row}
                            route={active.route}
                            onShowJson={() => {
                              setStatusFilter(String(status));
                              setExpandedId(null);
                              onShowJson();
                            }}
                          />
                        )}
                      </Fragment>
                    );
                  })}
            </tbody>
          ))}
      </RouteTable>
    </div>
  );
}
