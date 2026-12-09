import type { ReactNode } from 'react';
import { Badge, Button, cn } from '@evidence/desktop-ui-kit';
import { chainRunLabel, useLiveChain } from './LiveChainContext';
import type { LiveChainStatus } from '@evidence/canvas-interaction';
import {
  isEvidenceEntity,
  isParticipantEntity,
  isRoleEntity,
  evidenceTimeRolesOf,
  timeAttributeOf,
  type EntityAST,
} from '@evidence/schema';
import type {
  CanvasViewMode,
  FlowNodeOverlay,
  LayoutNode,
} from '@evidence/canvas-interaction';
import type { CardSummary } from './cardSummary';

import {
  CATEGORY_TOKENS,
  diagramType,
  entityKindLabel,
  entityRadius,
  entityShape,
  flowNodeOpacity,
  FLOW_HIGHLIGHT_STYLES,
  formatBusinessTimeWindow,
  ROLE_BADGE_STYLE,
  TERMINAL_REMEDY_LABELS,
} from './colors';

interface NodeCardProps {
  node: LayoutNode;
  selected: boolean;
  dimmed: boolean;
  highlighted: boolean;
  viewMode: CanvasViewMode;
  summary: CardSummary;
  outOfScope?: boolean;
  flowDimmed?: boolean;
  flowOverlay?: FlowNodeOverlay;
  stepMuted?: boolean;
  sequenceBadge?: ReactNode;
  primarySelected?: boolean;
  virtual?: boolean;
  onSelect: (nodeId: string, additive: boolean) => void;
  onDoubleClick?: (nodeId: string) => void;
}

export const chainStatusStyle = {
  locked: ['未到达', 'var(--color-border-strong)'],
  ready: ['可运行', 'var(--color-dev-accent)'],
  passed: ['通过', 'var(--color-success)'],
  async: ['202 Async', 'var(--color-chart-4)'],
  failed: ['未通过', 'var(--color-destructive)'],
  guard: ['防线命中', 'var(--color-destructive)'],
} satisfies Record<LiveChainStatus, readonly [string, string]>;

const businessTime = (entity: EntityAST): string | null => {
  if (!isEvidenceEntity(entity)) return null;
  const present = evidenceTimeRolesOf(entity).flatMap((role) => {
    const attribute = timeAttributeOf(entity, role);
    return attribute === undefined ? [] : [attribute];
  });
  return formatBusinessTimeWindow(
    present.map(({ name }) => name),
    (name) => present.find((attribute) => attribute.name === name)?.label,
  );
};

const roleLabelStyle = {
  backgroundColor: CATEGORY_TOKENS.role.tint,
  color: CATEGORY_TOKENS.role.text,
};
const participantLabelStyle = {
  backgroundColor: CATEGORY_TOKENS.participant.tint,
  color: CATEGORY_TOKENS.participant.text,
};

export const IntervalTaskBar = ({
  accent,
  textColor,
  window,
  start,
  deadline,
}: {
  accent: string;
  textColor: string;
  window: string | null;
  start: string | undefined;
  deadline: string | undefined;
}) => (
  <span
    aria-label={`履行时段：${window ?? '未设置'}`}
    data-start-attribute={start}
    data-end-attribute={deadline}
    data-node-shape="interval"
    title={window ?? undefined}
    className="mt-0.5 flex w-full items-center gap-1"
  >
    <span
      className="h-[6px] w-[6px] shrink-0 rounded-full"
      style={{ backgroundColor: accent }}
    />
    <span
      className="h-[4px] flex-1 rounded-full"
      style={{ backgroundColor: `${accent}66` }}
    />
    <span className="truncate text-[8px]" style={{ color: textColor }}>
      {window ?? '履行时段'}
    </span>
    <span
      className="h-[4px] flex-1 rounded-full"
      style={{ backgroundColor: `${accent}66` }}
    />
    <span
      className="h-[6px] w-[6px] shrink-0 rounded-full"
      style={{ backgroundColor: accent }}
    />
  </span>
);

export const MomentStamp = ({
  accent,
  tint,
  textColor,
  time,
  label,
  attributeName,
}: {
  accent: string;
  tint: string;
  textColor: string;
  time: string | null;
  label: string;
  attributeName: string | undefined;
}) => (
  <span
    aria-label={`${label}：${time ?? '未设置'}`}
    data-time-attribute={attributeName}
    data-node-shape="moment"
    className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-[1px] text-[8px] font-semibold"
    style={{ borderColor: accent, backgroundColor: tint, color: textColor }}
  >
    <span
      className="h-[6px] w-[6px] shrink-0 rounded-full border"
      style={{ borderColor: accent }}
    />
    <span className="truncate">
      {label}
      {time === null ? '' : ` · ${time}`}
    </span>
  </span>
);

/**
 * A tinted paper card in the business view and a white specification card in
 * the engineering view. Both retain the request window or confirmation stamp.
 */
export const NodeCard = ({
  node,
  selected,
  dimmed,
  highlighted,
  viewMode,
  summary,
  outOfScope = false,
  flowDimmed = false,
  flowOverlay,
  stepMuted = false,
  sequenceBadge,
  primarySelected = selected,
  virtual = false,
  onSelect,
  onDoubleClick,
}: NodeCardProps) => {
  const { entity, box } = node;
  const interactive = !outOfScope && (!virtual || !!flowOverlay);
  const flowColor = flowOverlay?.sequences.length
    ? FLOW_HIGHLIGHT_STYLES[flowOverlay.role]
    : undefined;
  const participantRole = flowOverlay?.participantRole;
  const ringColor =
    participantRole === 'actor'
      ? FLOW_HIGHLIGHT_STYLES.actorRing
      : participantRole === 'recipient'
        ? FLOW_HIGHLIGHT_STYLES.recipientRing
        : undefined;
  const progress = flowOverlay?.progressState;
  const frozen = progress === 'blocked';
  // The flow already uses box-shadow, so draw its selection outside that stroke.
  const selectionClass = flowOverlay
    ? 'outline-2 outline-offset-2 outline-primary'
    : primarySelected
      ? 'ring-2 ring-primary ring-offset-1'
      : 'ring-2 ring-primary/65';
  const chain = useLiveChain();
  const step = !virtual && !outOfScope ? chain.stepOf(entity.id) : undefined;
  const status = chain.overlay?.nodes
    .get(entity.id)
    ?.find(({ ref }) => ref === step?.ref)?.status;
  const guard =
    status === 'guard'
      ? step?.caseIds
          .map((id) => chain.snapshot?.caseReceipts[id])
          .find((result) => result?.passed && (result.status ?? 0) >= 400)
      : undefined;
  const runReceipt = guard ?? step?.receipt;
  const capturedId =
    typeof step?.receipt?.body === 'object' &&
    step.receipt.body !== null &&
    'id' in step.receipt.body &&
    typeof step.receipt.body.id === 'string'
      ? step.receipt.body.id
      : undefined;
  const standard = viewMode === 'standard';
  const token = CATEGORY_TOKENS[entity.category];
  const time = businessTime(entity);
  const shape = entityShape(entity);
  const pill =
    !standard &&
    (isParticipantEntity(entity) ||
      (isRoleEntity(entity) && entity.kind !== 'evidence'));
  const roleBadge =
    isEvidenceEntity(entity) && entity.kind !== 'contract'
      ? (summary.responsibility ??
        (standard ? summary.responsibilityRef : null))
      : null;
  const fields = summary.attributes.slice(0, 1);
  const [firstSubject, ...otherSubjects] = summary.subjectMatters;
  const remedies = summary.terminalRemedies.map(
    (kind) => TERMINAL_REMEDY_LABELS[kind],
  );
  const remaining =
    summary.remainingAttributes + summary.attributes.length - fields.length;
  const categoryAccent = token.stroke;
  const borderColor = frozen
    ? FLOW_HIGHLIGHT_STYLES.frozenStroke
    : status
      ? chainStatusStyle[status][1]
      : standard
        ? 'var(--color-border-strong)'
        : token.borderMuted;
  const inspectHint = onDoubleClick ? '双击查看对象详情' : undefined;
  const activate = (event: {
    altKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
  }) => {
    const additive = event.metaKey || event.ctrlKey;
    if (event.altKey && !additive && onDoubleClick) onDoubleClick(entity.id);
    else onSelect(entity.id, additive);
  };

  const card = (
    <div
      role={virtual && !flowOverlay ? 'group' : 'button'}
      tabIndex={interactive ? 0 : -1}
      aria-disabled={outOfScope || undefined}
      aria-label={`${entity.label}（${entityKindLabel(entity)}）`}
      aria-keyshortcuts={inspectHint ? 'Alt+Enter' : undefined}
      aria-pressed={virtual ? undefined : selected}
      title={inspectHint}
      data-node-id={entity.id}
      data-primary-selected={primarySelected || undefined}
      data-category={entity.category}
      data-flow-role={flowOverlay?.role}
      data-flow-progress={progress}
      data-chain-status={status}
      data-participant-role={participantRole}
      data-node-shape={shape}
      data-pill={pill || undefined}
      className={[
        'absolute flex cursor-pointer flex-col border text-left transition-[opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none',
        standard
          ? 'shadow-card-engineering'
          : 'items-center justify-center px-3 text-center shadow-card-business',
        selected ? selectionClass : '',
        highlighted && !selected ? 'ring-2 ring-ring' : '',
        dimmed ? 'opacity-20' : 'opacity-100',
        step ? 'pb-7' : '',
      ].join(' ')}
      style={{
        opacity:
          outOfScope || flowDimmed
            ? FLOW_HIGHLIGHT_STYLES.dimOpacity
            : flowNodeOpacity(flowOverlay, stepMuted),
        boxShadow:
          flowColor && !frozen && progress !== 'upcoming'
            ? `0 0 0 2px ${flowColor}`
            : undefined,
        borderStyle:
          frozen || progress === 'upcoming' || status === 'locked'
            ? 'dashed'
            : undefined,
        pointerEvents: outOfScope ? 'none' : undefined,
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        borderWidth: standard
          ? '1px 1px 1px 3px'
          : shape === 'moment'
            ? 1.5
            : 1,
        borderTopColor: borderColor,
        borderRightColor: borderColor,
        borderBottomColor: borderColor,
        borderLeftColor: standard && !frozen ? categoryAccent : borderColor,
        backgroundColor: standard ? 'var(--color-surface)' : token.businessFill,
        borderRadius: pill
          ? box.height / 2
          : isRoleEntity(entity) && entity.kind === 'evidence'
            ? 2
            : entityRadius(entity),
      }}
      onClick={(event) => interactive && activate(event)}
      onDoubleClick={(event) => {
        if (!interactive || !onDoubleClick || event.metaKey || event.ctrlKey)
          return;
        event.preventDefault();
        onDoubleClick(entity.id);
      }}
      onKeyDown={(event) => {
        if (!interactive) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate(event);
        }
      }}
    >
      {ringColor && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[3px] rounded-[inherit] border-2"
          style={{
            borderColor: ringColor,
            borderStyle: participantRole === 'recipient' ? 'dashed' : 'solid',
          }}
        />
      )}
      {ringColor && (
        <span
          className="absolute -top-2 left-1 rounded-full px-1.5 text-[10px] font-semibold text-white"
          style={{ backgroundColor: ringColor }}
        >
          {participantRole === 'actor' ? '执行方' : '接收方'}
        </span>
      )}
      {flowOverlay &&
        (frozen ||
          flowOverlay.breached ||
          flowOverlay.isStart ||
          flowOverlay.isEnd ||
          flowOverlay.isForkPoint) && (
          <span
            className="absolute -top-2 right-1 z-1 flex gap-1 rounded-full border border-white px-1.5 text-[10px] font-semibold text-white"
            style={{
              backgroundColor: flowOverlay.breached
                ? FLOW_HIGHLIGHT_STYLES.breach
                : frozen
                  ? FLOW_HIGHLIGHT_STYLES.frozenStroke
                  : flowColor,
              scale: 'var(--flow-inverse-zoom, 1)',
              transformOrigin: 'right bottom',
            }}
          >
            {flowOverlay.breached && <span>触发违约</span>}
            {frozen && <span>已冻结</span>}
            {flowOverlay.isStart && <span>起</span>}
            {flowOverlay.isForkPoint && (
              <span>从第 {flowOverlay.forkSequence} 步转入</span>
            )}
            {flowOverlay.isEnd && <span>终</span>}
          </span>
        )}
      {roleBadge && (
        <span
          data-responsible-role={summary.responsibilityRef}
          aria-label={`责任角色：${roleBadge}`}
          title={
            standard
              ? `责任角色：${roleBadge}（${summary.responsibilityRef}）`
              : `责任角色：${roleBadge}`
          }
          className={`absolute ${flowOverlay ? '-bottom-2' : '-top-2'} right-1 z-1 max-w-[65%] truncate rounded-md border px-1.5 text-[10px] font-semibold`}
          style={{
            backgroundColor: ROLE_BADGE_STYLE.fill,
            borderColor: ROLE_BADGE_STYLE.border,
            color: ROLE_BADGE_STYLE.text,
          }}
        >
          {roleBadge}
        </span>
      )}
      <header
        className={
          standard
            ? 'flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-border px-2 pt-2 pb-1 text-foreground'
            : 'w-full text-foreground'
        }
      >
        <span
          className={
            standard
              ? 'truncate text-[12px] leading-tight font-semibold'
              : 'line-clamp-2 text-sm leading-tight font-semibold'
          }
          title={
            inspectHint ? `${entity.label} · ${inspectHint}` : entity.label
          }
        >
          {entity.label}
        </span>
        {standard && (
          <span
            className="max-w-[48%] shrink-0 truncate rounded bg-muted/70 px-1.5 py-0.5 text-[9px] leading-tight font-medium text-secondary-foreground"
            title={`${token.label} · ${entityKindLabel(entity)}`}
          >
            <span className="block font-mono text-muted-foreground">
              &lt;{diagramType(entity)}&gt;
            </span>
            <span>{entityKindLabel(entity)}</span>
          </span>
        )}
      </header>
      <div
        className={`flex min-h-0 max-w-full flex-col justify-center gap-0.5 overflow-hidden px-2 text-[9px] leading-tight ${standard ? 'flex-1' : ''}`}
      >
        <div className="flex min-w-0 max-w-full items-center gap-1 empty:hidden">
          {summary.compensation && (
            <Badge
              variant="role"
              style={roleLabelStyle}
              data-flow-badge="breach_compensation"
            >
              违约补偿
            </Badge>
          )}
          {remedies.length > 0 && (
            <Badge
              variant="outline"
              className="text-secondary-foreground"
              data-flow-badge="terminal-remedy"
              title={remedies.join('、')}
            >
              救济终点 · {remedies[0]}
              {remedies.length > 1 ? ` +${remedies.length - 1}` : ''}
            </Badge>
          )}
          {firstSubject && (
            <Badge
              variant="participant"
              style={participantLabelStyle}
              data-subject-matter={firstSubject.id}
              title={summary.subjectMatters
                .map(({ label }) => label)
                .join('、')}
              className="min-w-0 shrink"
            >
              <span className="truncate">标的：{firstSubject.label}</span>
              {otherSubjects.length > 0 && <span>+{otherSubjects.length}</span>}
            </Badge>
          )}
          {isEvidenceEntity(entity) && entity.kind === 'fulfillment_request' ? (
            <span
              data-rights-claim=""
              className="min-w-0 truncate rounded px-1 text-[8px]"
              style={roleLabelStyle}
              title={`主张方：${summary.partyBadge?.label ?? summary.responsibility ?? '待声明'}`}
            >
              权利方主张
            </span>
          ) : null}

          {summary.partyBadge !== null ? (
            <span
              className={cn(
                'min-w-0 truncate rounded border border-domain-participant-border px-1',
                !standard && 'absolute bottom-1 left-1 max-w-1/2',
              )}
              style={participantLabelStyle}
              title={`当事人：${summary.partyBadge.participants
                .map(({ label, id }) =>
                  standard ? `${label}（${id}）` : label,
                )
                .join('、')}`}
              aria-label={`当事人：${summary.partyBadge.label}`}
              data-card-party-badge=""
            >
              ◉ {summary.partyBadge.label}
              {summary.partyBadge.total > 1
                ? ` +${summary.partyBadge.total - 1}`
                : ''}
            </span>
          ) : null}
        </div>
        {standard && !virtual ? (
          <span
            className="max-w-full truncate font-mono text-[8px] text-muted-foreground"
            title={entity.id}
          >
            {entity.id} · {entity.name}
          </span>
        ) : null}
        {shape === 'interval' ? (
          <IntervalTaskBar
            accent={token.stroke}
            textColor={token.text}
            window={time}
            start={timeAttributeOf(entity, 'start')?.name}
            deadline={timeAttributeOf(entity, 'deadline')?.name}
          />
        ) : null}
        {shape === 'moment' ? (
          <MomentStamp
            accent={token.stroke}
            tint={token.tint}
            textColor={token.text}
            time={time}
            attributeName={timeAttributeOf(entity, 'occurrence')?.name}
            label={
              entity.kind === 'fulfillment_confirmation'
                ? '盖章确认'
                : entity.kind === 'contract'
                  ? '签署时刻'
                  : '凭证时刻'
            }
          />
        ) : null}
      </div>
      {standard && !virtual ? (
        <div
          data-card-meta=""
          className="flex shrink-0 flex-col gap-0.5 border-t border-border bg-muted/45 px-2 py-1 text-[9px] leading-tight text-secondary-foreground tabular-nums"
        >
          {time !== null ? (
            <div className="truncate" title={time}>
              时间：{time}
            </div>
          ) : null}
          {fields.map((field) => (
            <div
              key={field.name}
              className="flex min-w-0 items-center gap-1 text-secondary-foreground"
              title={`${field.label}${field.valueType === undefined ? '' : `: ${field.valueType}`}`}
            >
              <span className="truncate font-mono">
                {field.name}
                {field.valueType === undefined ? '' : `: ${field.valueType}`}
                {field.key ? ' · 核心要素' : ''}
              </span>
              {field.derived && (
                <span
                  aria-label="派生字段"
                  title="按公式计算"
                  className="shrink-0 text-info"
                >
                  🔒
                </span>
              )}
            </div>
          ))}
          {fields.length === 0 ? <span>无属性</span> : null}
          {remaining > 0 ? <span>另有 {remaining} 个字段</span> : null}
          <div className="flex justify-between gap-1">
            <span>核心要素 {summary.keyDataCount}</span>
            {summary.rules.length ? (
              <span
                className="rounded px-1"
                style={roleLabelStyle}
                title={summary.rules.join('、')}
              >
                规则 {summary.rules.length}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
  return (
    <>
      {card}
      {step && status && (
        <div
          className="nodrag nopan absolute z-2 flex items-center justify-between gap-1 rounded-b border-t border-border bg-surface px-2 text-[10px]"
          style={{
            left: box.x + 3,
            top: box.y + box.height - 27,
            width: box.width - 6,
            height: 26,
          }}
        >
          <span
            className="min-w-0 truncate font-semibold"
            style={{ color: chainStatusStyle[status][1] }}
            title={capturedId ? `捕获 ID：${capturedId}` : undefined}
          >
            {chainStatusStyle[status][0]}
            {runReceipt?.status && status !== 'async'
              ? ` · ${runReceipt.status}`
              : ''}
            {runReceipt ? ` · ${runReceipt.durationMs} ms` : ''}
            {capturedId ? ` · ${capturedId}` : ''}
          </span>
          {step.url && (
            <Button
              size="xs"
              variant={step.receipt ? 'outline' : 'default'}
              disabled={chain.busy}
              onClick={(event) => {
                event.stopPropagation();
                chain.focusStep(step.ref, step.entityId);
                chain.invoke([{ stepRef: step.ref }]);
              }}
            >
              {chainRunLabel(!!step.receipt)}
            </Button>
          )}
        </div>
      )}
      {sequenceBadge && (
        <div
          className="absolute -top-2 -left-2 z-2"
          style={{
            opacity: flowNodeOpacity(flowOverlay, stepMuted),
          }}
        >
          {sequenceBadge}
        </div>
      )}
    </>
  );
};
