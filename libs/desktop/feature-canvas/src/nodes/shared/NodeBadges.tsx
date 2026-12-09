import type { ReactNode } from 'react';
import { Badge, cn } from '@evidence/desktop-ui-kit';
import {
  CATEGORY_TOKENS,
  ROLE_BADGE_STYLE,
  TERMINAL_REMEDY_LABELS,
} from '../../colors';
import type { CardSummary } from '../../cardSummary';

export const roleLabelStyle = {
  backgroundColor: CATEGORY_TOKENS.role.tint,
  color: CATEGORY_TOKENS.role.text,
};
const participantLabelStyle = {
  backgroundColor: CATEGORY_TOKENS.participant.tint,
  color: CATEGORY_TOKENS.participant.text,
};

export function NodeBadges({
  summary,
  partyBadge,
  standard,
  children,
}: {
  summary: CardSummary;
  partyBadge: CardSummary['partyBadge'];
  standard: boolean;
  children?: ReactNode;
}) {
  const [firstSubject, ...otherSubjects] = summary.subjectMatters;
  const remedies = summary.terminalRemedies.map(
    (kind) => TERMINAL_REMEDY_LABELS[kind],
  );
  return (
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
          title={summary.subjectMatters.map(({ label }) => label).join('、')}
          className="min-w-0 shrink"
        >
          <span className="truncate">标的：{firstSubject.label}</span>
          {otherSubjects.length > 0 && <span>+{otherSubjects.length}</span>}
        </Badge>
      )}
      {children}
      {partyBadge !== null ? (
        <span
          className={cn(
            'min-w-0 truncate rounded border border-domain-participant-border px-1',
            !standard && 'absolute bottom-1 left-1 max-w-1/2',
          )}
          style={participantLabelStyle}
          title={`当事人：${partyBadge.participants
            .map(({ label, id }) => (standard ? `${label}（${id}）` : label))
            .join('、')}`}
          aria-label={`当事人：${partyBadge.label}`}
          data-card-party-badge=""
        >
          ◉ {partyBadge.label}
          {partyBadge.total > 1 ? ` +${partyBadge.total - 1}` : ''}
        </span>
      ) : null}
    </div>
  );
}

export function ResponsibilityBadge({
  summary,
  standard,
  hasFlow,
}: {
  summary: CardSummary;
  standard: boolean;
  hasFlow: boolean;
}) {
  const roleBadge =
    summary.responsibility ?? (standard ? summary.responsibilityRef : null);
  if (!roleBadge) return null;
  return (
    <span
      data-responsible-role={summary.responsibilityRef}
      aria-label={`责任角色：${roleBadge}`}
      title={
        standard
          ? `责任角色：${roleBadge}（${summary.responsibilityRef}）`
          : `责任角色：${roleBadge}`
      }
      className={`absolute ${hasFlow ? '-bottom-2' : '-top-2'} right-1 z-1 max-w-[65%] truncate rounded-md border px-1.5 text-[10px] font-semibold`}
      style={{
        backgroundColor: ROLE_BADGE_STYLE.fill,
        borderColor: ROLE_BADGE_STYLE.border,
        color: ROLE_BADGE_STYLE.text,
      }}
    >
      {roleBadge}
    </span>
  );
}
