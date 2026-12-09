import type { ReactNode } from 'react';
import { timeAttributeOf } from '@evidence/schema';
import { CATEGORY_TOKENS } from '../../colors';
import type { CardSummary } from '../../cardSummary';
import { createEntityStrategy } from '../shared/createEntityStrategy';
import { IntervalTaskBar } from '../shared/IntervalTaskBar';
import { MomentStamp } from '../shared/MomentStamp';
import { NodeBadges, ResponsibilityBadge } from '../shared/NodeBadges';
import type { EntityLeafNodeType } from '@evidence/canvas-interaction';

type EvidenceNodeType = Extract<EntityLeafNodeType, `evidence.${string}`>;

interface EvidencePresentation {
  diagramType: string;
  momentLabel?: string;
  responsibilityBadge?: boolean;
  partyBadge?: boolean;
  renderBadge?: (summary: CardSummary) => ReactNode;
}

const token = CATEGORY_TOKENS.evidence;

export function createEvidenceStrategy<T extends EvidenceNodeType>(
  type: T,
  {
    diagramType,
    momentLabel,
    responsibilityBadge = true,
    partyBadge = true,
    renderBadge,
  }: EvidencePresentation,
) {
  return createEntityStrategy(
    type,
    { diagramType, momentLabel, partyBadge, token },
    ({ node: { entity }, summary }, standard, hasFlow) => {
      const start = momentLabel ? undefined : timeAttributeOf(entity, 'start');
      const deadline = momentLabel
        ? undefined
        : timeAttributeOf(entity, 'deadline');
      const occurrence = momentLabel
        ? timeAttributeOf(entity, 'occurrence')
        : undefined;
      const window = [start, deadline]
        .flatMap((attribute) => (attribute ? [attribute.label] : []))
        .join(' → ');
      const time = momentLabel ? (occurrence?.label ?? null) : window || null;
      return {
        time,
        badges: (
          <NodeBadges
            summary={summary}
            standard={standard}
            partyBadge={partyBadge ? summary.partyBadge : null}
          >
            {renderBadge?.(summary)}
          </NodeBadges>
        ),
        responsibility: responsibilityBadge ? (
          <ResponsibilityBadge
            summary={summary}
            standard={standard}
            hasFlow={hasFlow}
          />
        ) : null,
        children: momentLabel ? (
          <MomentStamp
            accent={token.stroke}
            tint={token.tint}
            textColor={token.text}
            time={time}
            attributeName={occurrence?.name}
            label={momentLabel}
          />
        ) : (
          <IntervalTaskBar
            accent={token.stroke}
            textColor={token.text}
            window={time}
            start={start?.name}
            deadline={deadline?.name}
          />
        ),
      };
    },
  );
}
