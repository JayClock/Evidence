import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FlowActiveCallout } from '@evidence-poc/evidence-canvas-interaction';
import { StoryCalloutOverlay } from './StoryCalloutOverlay';

const fork = {
  flowId: 'late',
  title: '延期交付',
  step: 4,
  reason: '未按期交付',
};
const callout: FlowActiveCallout = {
  sequence: 2,
  label: '2',
  workObjectNodeId: 'request',
  workObjectLabel: '请求',
  actorLabel: '采购方',
  actorParties: ['甲公司', '分公司'],
  recipientParties: ['乙公司'],
  playedRoleLabels: ['付款依据'],
  recipientLabel: '供应方',
  action: '提交',
  inherited: true,
  breached: true,
  blocked: false,
  canExploreStep: true,
  collapsedActorContextId: 'purchase',
  forks: [fork],
};
describe('StoryCalloutOverlay', () => {
  it.each(['bottom', 'docked'] as const)(
    'keeps the narrative and its actions available at %s',
    (side) => {
      const onExploreStep = vi.fn(),
        onSelectFork = vi.fn(),
        onExpandContext = vi.fn();
      render(
        <StoryCalloutOverlay
          callout={
            side === 'bottom'
              ? { ...callout, actionPhrase: '签发《请求》' }
              : callout
          }
          placement={{
            side,
            rect:
              side === 'docked'
                ? null
                : { x: 0, y: 30, width: 272, height: 64 },
            score: 0,
          }}
          width={272}
          scale={1}
          onExploreStep={onExploreStep}
          onSelectFork={onSelectFork}
          onExpandContext={onExpandContext}
        />,
      );
      const region = screen.getByRole('region', { name: '当前步叙事' });
      expect(region).toHaveAttribute('data-callout-side', side);
      expect(region).toHaveTextContent(
        `第 2 步 · 采购方（甲公司、分公司）向供应方（乙公司）${side === 'bottom' ? '签发' : '提交'}《请求》`,
      );
      expect(region).toHaveTextContent('扮演《付款依据》');
      expect(region).toHaveTextContent('触发违约');
      expect(region).toHaveTextContent('前置步骤');
      fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
      fireEvent.click(screen.getByRole('button', { name: /分支 · 延期交付/ }));
      fireEvent.click(screen.getByRole('button', { name: '展开执行方上下文' }));
      expect(onExploreStep).toHaveBeenCalledOnce();
      expect(onSelectFork).toHaveBeenCalledWith(fork);
      expect(onExpandContext).toHaveBeenCalledWith('purchase');
    },
  );
});
