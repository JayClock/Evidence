import type {
  ContextKind,
  EntityAST,
  EvidenceKind,
  ParticipantEntityAST,
  RoleEntityAST,
} from '@evidence/schema';
import type { Size } from '../geometry.js';
import type { CanvasViewMode } from './types.js';

export type ContextNodeType = `context.${ContextKind}`;
export type EntityLeafNodeType =
  | `evidence.${EvidenceKind}`
  | `role.${RoleEntityAST['kind']}`
  | `participant.${ParticipantEntityAST['kind']}`;
export type VirtualNodeType = 'virtual.collapsed_context';
export type CanvasNodeType =
  | ContextNodeType
  | EntityLeafNodeType
  | VirtualNodeType;

export interface NodeDescriptor<T extends CanvasNodeType = CanvasNodeType> {
  type: T;
  isContainer: boolean;
  isVirtual: boolean;
  shape: 'container' | 'interval' | 'moment' | 'card' | 'pill';
  measureSize: (viewMode: CanvasViewMode) => Size;
}

const containerSize = (): Size => ({ width: 260, height: 84 });
const cardSize = (viewMode: CanvasViewMode): Size => ({
  width: 220,
  height: viewMode === 'simplified' ? 82 : 156,
});
const pillSize = (viewMode: CanvasViewMode): Size =>
  viewMode === 'simplified' ? { width: 180, height: 54 } : cardSize(viewMode);

function describe<T extends CanvasNodeType>(
  type: T,
  shape: NodeDescriptor['shape'],
  isVirtual = false,
): NodeDescriptor<T> {
  return {
    type,
    shape,
    isContainer: shape === 'container',
    isVirtual,
    measureSize:
      shape === 'container'
        ? containerSize
        : shape === 'pill'
          ? pillSize
          : cardSize,
  };
}

export const NODE_DESCRIPTOR_MANIFEST = {
  'virtual.collapsed_context': describe(
    'virtual.collapsed_context',
    'card',
    true,
  ),
  'context.contract': describe('context.contract', 'container'),
  'context.pre_contract': describe('context.pre_contract', 'container'),
  'context.domain': describe('context.domain', 'container'),
  'evidence.rfp': describe('evidence.rfp', 'interval'),
  'evidence.proposal': describe('evidence.proposal', 'interval'),
  'evidence.fulfillment_request': describe(
    'evidence.fulfillment_request',
    'interval',
  ),
  'evidence.contract': describe('evidence.contract', 'moment'),
  'evidence.fulfillment_confirmation': describe(
    'evidence.fulfillment_confirmation',
    'moment',
  ),
  'evidence.other_evidence': describe('evidence.other_evidence', 'moment'),
  'role.party': describe('role.party', 'pill'),
  'role.domain': describe('role.domain', 'pill'),
  'role.third_party': describe('role.third_party', 'pill'),
  'role.context': describe('role.context', 'pill'),
  'role.evidence': describe('role.evidence', 'card'),
  'participant.party': describe('participant.party', 'pill'),
  'participant.thing': describe('participant.thing', 'pill'),
} satisfies { [T in CanvasNodeType]: NodeDescriptor<T> };

export const getNodeDescriptor = (type: CanvasNodeType): NodeDescriptor =>
  NODE_DESCRIPTOR_MANIFEST[type];

export const isContextNodeType = (
  type: CanvasNodeType,
): type is ContextNodeType => getNodeDescriptor(type).isContainer;

export function resolveEntityNodeType(
  entity: EntityAST,
  options?: { virtualCollapsed?: boolean },
): CanvasNodeType {
  if (options?.virtualCollapsed) return 'virtual.collapsed_context';
  switch (entity.category) {
    case 'context':
      return `context.${entity.kind}`;
    case 'evidence':
      return `evidence.${entity.kind}`;
    case 'role':
      return `role.${entity.kind}`;
    case 'participant':
      return `participant.${entity.kind}`;
  }
}
