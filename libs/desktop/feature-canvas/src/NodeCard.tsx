import type { ReactNode } from 'react';
import { Badge, cn } from '@evidence-poc/desktop-ui-kit';

import { useArchitectureOverlay } from './ArchitectureOverlayContext';
import { ArchitectureRoutes } from './ArchitectureRoutes';
import { EVOLUTION_TIERS } from './architectureStyles';
import {
  KEY_DATA_SOURCE_LABELS,
  evidenceTimeRolesOf,
  isKeyDataResolved,
  timeAttributeOf,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import type {
  CanvasViewMode,
  FlowNodeOverlay,
  LayoutNode,
} from '@evidence-poc/evidence-canvas-interaction';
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
  roleControl?: ReactNode;
  virtual?: boolean;
  onSelect: (nodeId: string, additive: boolean) => void;
}

const EMPTY_ROUTES = [] as const;

const businessTime = (entity: EntityAST): string | null => {
  if (entity.category !== 'evidence') return null;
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
  backgroundColor: CATEGORY_TOKENS.role.fill,
  color: CATEGORY_TOKENS.role.text,
};
const participantLabelStyle = {
  backgroundColor: CATEGORY_TOKENS.participant.fill,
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
  textColor,
  time,
  label,
  attributeName,
}: {
  accent: string;
  textColor: string;
  time: string | null;
  label: string;
  attributeName: string | undefined;
}) => (
  <span
    aria-label={`${label}：${time ?? '未设置'}`}
    data-time-attribute={attributeName}
    data-node-shape="moment"
    className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full border-2 border-double px-1.5 py-[1px] text-[8px] font-semibold"
    style={{ borderColor: accent, color: textColor }}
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

/** Show declared parameter labels and unanimous example values, never invent
 * constants or silently choose a branch's conflicting sample value. */
export const CapabilityChips = ({ entity }: { entity: EntityAST }) => {
  if (entity.category !== 'participant' || !entity.domainRole) return null;
  return (
    <div
      data-capability={entity.domainRole}
      className="mt-1 flex max-w-full flex-col gap-0.5 text-[9px]"
      style={{ color: CATEGORY_TOKENS.participant.text }}
    >
      <span className="rounded-full border border-domain-participant-border bg-surface px-2 font-semibold">
        {entity.domainRole === 'calculator' ? 'ƒ 测算器' : '✓ 核验器'}
      </span>
      {(entity.attributes ?? []).slice(0, 3).map((attribute) => {
        return (
          <span
            key={attribute.name}
            className="truncate rounded border border-domain-participant-border/50 px-1"
            title={attribute.meaning}
          >
            {attribute.label ?? attribute.name}
          </span>
        );
      })}
    </div>
  );
};

/**
 * One placed business object, drawn as the paper the method talks about.
 *
 * The metaphor is a sticky note on a workshop board rather than a UML box: a
 * tinted sheet, a coloured spine naming the category, and a shape that tells a
 * request window from a confirmation stamp without reading the label.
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
  roleControl,
  virtual = false,
  onSelect,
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
  const { elasticity, evolution, stale } = useArchitectureOverlay();
  const elasticNode = elasticity?.nodes.get(entity.id);
  const evolutionNode = evolution?.nodes.get(entity.id);
  const tier = evolutionNode && EVOLUTION_TIERS[evolutionNode.tier];
  const token = CATEGORY_TOKENS[entity.category];
  const time = businessTime(entity);
  const shape = entityShape(entity);
  const standard = viewMode !== 'simplified';
  const pill =
    !standard &&
    (entity.category === 'participant' ||
      (entity.category === 'role' && entity.kind !== 'evidence'));
  const roleBadge =
    entity.category === 'evidence' && entity.kind !== 'contract'
      ? (summary.responsibility ??
        (standard ? summary.responsibilityRef : null))
      : null;
  const expanded = viewMode === 'expanded';
  const fields = summary.attributes.slice(0, expanded ? 3 : 1);
  const formulas = expanded ? summary.ruleFormulas?.slice(0, 2) : undefined;
  const [firstSubject, ...otherSubjects] = summary.subjectMatters;
  const remedies = summary.terminalRemedies.map(
    (kind) => TERMINAL_REMEDY_LABELS[kind],
  );
  const remaining =
    summary.remainingAttributes + summary.attributes.length - fields.length;
  const baseFill = standard ? token.fill : token.simplifiedFill;
  const socket = evolutionNode?.isSocket;
  const strategy = evolutionNode?.isCalculator;

  const card = (
    <div
      role={virtual && !flowOverlay ? 'group' : 'button'}
      tabIndex={interactive ? 0 : -1}
      aria-disabled={outOfScope || undefined}
      aria-label={`${entity.label}（${entityKindLabel(entity)}）`}
      aria-pressed={virtual ? undefined : selected}
      data-node-id={entity.id}
      data-primary-selected={primarySelected || undefined}
      data-category={entity.category}
      data-flow-role={flowOverlay?.role}
      data-flow-progress={progress}
      data-evolution-tier={evolutionNode?.tier}
      data-evolution-socket={socket || undefined}
      data-participant-role={participantRole}
      data-node-shape={shape}
      data-pill={pill || undefined}
      className={[
        'absolute flex cursor-pointer flex-col border text-left shadow-sm transition-[opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none',
        standard ? '' : 'items-center justify-center px-3 text-center',
        selected ? selectionClass : '',
        highlighted && !selected ? 'ring-2 ring-ring' : '',
        dimmed ? 'opacity-20' : 'opacity-100',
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
          frozen || progress === 'upcoming' || socket ? 'dashed' : undefined,
        pointerEvents: outOfScope ? 'none' : undefined,
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        borderColor: frozen
          ? FLOW_HIGHLIGHT_STYLES.frozenStroke
          : socket
            ? 'var(--color-success)'
            : (tier?.stroke ?? token.stroke),
        backgroundColor: tier
          ? `color-mix(in srgb, ${tier.fill} 42%, ${baseFill})`
          : baseFill,
        borderWidth: shape === 'moment' || socket ? 2 : 1.5,
        borderRadius: pill
          ? box.height / 2
          : entity.category === 'role' && entity.kind === 'evidence'
            ? 2
            : entityRadius(entity),
      }}
      onClick={(event) =>
        interactive && onSelect(entity.id, event.metaKey || event.ctrlKey)
      }
      onKeyDown={(event) => {
        if (!interactive) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(entity.id, event.metaKey || event.ctrlKey);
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
      {roleBadge && !roleControl && (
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
      {elasticNode?.asyncWaitPoint || strategy ? (
        <Badge
          variant={strategy ? 'participant' : 'info'}
          className={cn(
            'pointer-events-none absolute right-1 z-1',
            roleBadge || roleControl ? '-top-6' : '-top-2',
          )}
          data-architecture-node-badge=""
        >
          {strategy ? '策略计算' : '异步等待'}
        </Badge>
      ) : null}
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
          title={entity.label}
        >
          {entity.label}
        </span>
        {standard && (
          <span
            className="max-w-[48%] shrink-0 truncate rounded px-1.5 py-0.5 text-[9px] leading-tight font-medium"
            style={{ color: token.text, backgroundColor: token.fill }}
            title={`${token.label} · ${entityKindLabel(entity)}`}
          >
            <span className="block">&lt;{diagramType(entity)}&gt;</span>
            <span>{entityKindLabel(entity)}</span>
          </span>
        )}
      </header>
      <div
        className={`flex min-h-0 max-w-full flex-col justify-center gap-0.5 overflow-hidden px-2 text-[9px] leading-tight ${standard ? 'flex-1' : ''}`}
      >
        <div className="flex min-w-0 max-w-full items-center gap-1 empty:hidden">
          {(summary.evidenceSocket || socket) && (
            <Badge
              variant={socket ? 'success' : 'role'}
              style={socket ? undefined : roleLabelStyle}
              data-evidence-socket=""
            >
              {socket ? '已隔离插槽' : '凭证角色化'}
            </Badge>
          )}
          {standard && (
            <>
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
                  {otherSubjects.length > 0 && (
                    <span>+{otherSubjects.length}</span>
                  )}
                </Badge>
              )}
              {entity.category === 'evidence' &&
              entity.kind === 'fulfillment_request' ? (
                <span
                  data-rights-claim=""
                  className="min-w-0 truncate rounded px-1 text-[8px]"
                  style={roleLabelStyle}
                  title={`主张方：${summary.partyBadge?.label ?? summary.responsibility ?? '待声明'}`}
                >
                  权利方主张
                </span>
              ) : null}
            </>
          )}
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
            className="max-w-full truncate text-[8px] text-secondary-foreground"
            title={entity.id}
          >
            {entity.id}
          </span>
        ) : null}
        {standard && shape === 'interval' ? (
          <IntervalTaskBar
            accent={token.stroke}
            textColor={token.text}
            window={time}
            start={timeAttributeOf(entity, 'start')?.name}
            deadline={timeAttributeOf(entity, 'deadline')?.name}
          />
        ) : null}
        {standard && shape === 'moment' ? (
          <MomentStamp
            accent={token.stroke}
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
        {standard && <CapabilityChips entity={entity} />}
      </div>
      {elasticity && entity.category === 'evidence' ? (
        <ArchitectureRoutes
          routes={elasticNode?.routes ?? EMPTY_ROUTES}
          stale={stale}
          compact={!standard}
          reservePartyBadge={summary.partyBadge !== null}
        />
      ) : null}
      {standard && !virtual ? (
        <div
          data-card-meta=""
          className="flex shrink-0 flex-col gap-0.5 border-t border-border px-2 py-1 text-[9px] leading-tight text-secondary-foreground"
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
              {!expanded || field.source === undefined ? null : (
                <span
                  data-key-data-source={field.source}
                  title={KEY_DATA_SOURCE_LABELS[field.source]}
                  className={
                    isKeyDataResolved(field.source)
                      ? 'shrink-0 rounded bg-success-subtle px-1 text-success'
                      : 'shrink-0 rounded border border-dashed border-border px-1'
                  }
                >
                  {KEY_DATA_SOURCE_LABELS[field.source].split('（')[0]}
                </span>
              )}
            </div>
          ))}
          {fields.length === 0 ? <span>无属性</span> : null}
          {remaining > 0 ? <span>另有 {remaining} 个字段</span> : null}
          {formulas?.map((rule) => (
            <div
              key={rule.id}
              data-card-rule={rule.id}
              className="truncate font-mono text-[8px]"
              style={{ color: ROLE_BADGE_STYLE.text }}
              title={`${rule.label}\n${rule.expression}`}
              aria-label={`${rule.label}的规则公式：${rule.expression}`}
            >
              ƒ {rule.expression}
            </div>
          ))}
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
      {roleControl}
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
