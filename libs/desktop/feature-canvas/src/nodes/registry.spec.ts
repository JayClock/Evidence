import {
  NODE_DESCRIPTOR_MANIFEST,
  type CanvasNodeType,
} from '@evidence/canvas-interaction';
import { describe, expect, it } from 'vitest';
import { getNodeStrategy, NODE_STRATEGY_MANIFEST, NODE_TYPES } from './index';

const types = Object.keys(NODE_DESCRIPTOR_MANIFEST) as CanvasNodeType[];

describe('canvas strategy registry', () => {
  it('registers a distinct React Flow component for every descriptor', () => {
    expect(Object.keys(NODE_STRATEGY_MANIFEST).sort()).toEqual(
      types.toSorted(),
    );
    expect(Object.keys(NODE_TYPES).sort()).toEqual(types.toSorted());
    expect(Object.isFrozen(NODE_TYPES)).toBe(true);
    expect(new Set(Object.values(NODE_TYPES)).size).toBe(types.length);
    expect(getNodeStrategy('constructor')).toBeUndefined();
    expect(getNodeStrategy('unknown')).toBeUndefined();
    expect(getNodeStrategy(undefined)).toBeUndefined();
  });

  it.each(types)(
    '%s has matching capabilities and minimap presentation',
    (type) => {
      const descriptor = NODE_DESCRIPTOR_MANIFEST[type];
      const strategy = NODE_STRATEGY_MANIFEST[type];
      expect(getNodeStrategy(type)).toBe(strategy);
      expect(strategy.type).toBe(type);
      expect(NODE_TYPES[type]).toBe(strategy.component);
      const realLeaf = !descriptor.isContainer && !descriptor.isVirtual;
      expect(strategy.capabilities).toEqual({
        isContainer: descriptor.isContainer,
        selectable: realLeaf,
        inspectable: realLeaf,
        supportsFlowPreview: !descriptor.isContainer,
        supportsLiveChain: realLeaf,
      });
      expect(
        strategy.presentation.minimapColor({
          id: 'sample',
          type,
          data: {},
          position: { x: 0, y: 0 },
        }),
      ).toBeTruthy();
    },
  );

  it.each([
    ['evidence.rfp', 'RFP', undefined, true],
    ['evidence.proposal', 'Prop', undefined, true],
    ['evidence.fulfillment_request', 'FR', undefined, true],
    ['evidence.contract', 'Contract', '签署时刻', false],
    ['evidence.fulfillment_confirmation', 'FC', '盖章确认', true],
    ['evidence.other_evidence', 'Proof', '凭证时刻', true],
  ] as const)(
    '%s declares its evidence presentation',
    (type, diagramType, momentLabel, partyBadge) => {
      const { presentation } = NODE_STRATEGY_MANIFEST[type];
      expect(presentation.diagramType).toBe(diagramType);
      expect(presentation.momentLabel).toBe(momentLabel);
      expect(presentation.partyBadge).toBe(partyBadge);
    },
  );
});
