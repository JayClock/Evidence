import type { CardinalityAST, DomainModelDocument } from '@evidence/schema';
import type { ModelSelection } from '@evidence/model-session';
import type { AgentTurnFocus, RehearsalScope } from './agentIpc.js';

export interface CanvasAiIntent {
  focus: AgentTurnFocus;
  prompt?: string;
  readOnly?: boolean;
  rehearsal?: RehearsalScope;
  /** Set false to skip framing newly created evidence on an empty canvas. */
  sketch?: boolean;
}

/** Provenance for an unsent field revision in the workbench composer. */
export interface FieldRevisionDraftIntent extends CanvasAiIntent {
  target: {
    stepRef: string;
    entityRef: string;
    fieldName: string;
    revision?: number;
  };
  operation: 'set_derived' | 'edit_derivation' | 'restore_derivation';
  originalRule?: { id: string; expression: string };
}

export const roleificationIntent = {
  label: '角色化并反转依赖',
  prompt:
    '请核对所选履约确认的核心合同与外部提供方，和我确认能力角色的业务含义与名称后，再用 roleify_and_invert_dependency 提交反转依赖的补丁。',
};

export interface CanvasQuickMutatorActions {
  renameEntity(input: {
    entityId: string;
    label?: string;
    name?: string;
    key?: string;
  }): boolean | Promise<boolean>;
  renameRelationship(id: string, label: string): boolean | Promise<boolean>;
  updateCardinality(input: {
    relationshipId: string;
    end: 'source' | 'target';
    cardinality?: CardinalityAST;
  }): boolean | Promise<boolean>;
  rebindResponsibleRole(
    evidenceRef: string,
    roleRef?: string,
  ): boolean | Promise<boolean>;
  deleteSelection(selection: ModelSelection): void;
  lockRequestInput(
    evidenceRef: string,
    attribute: string,
    expectedDocument?: DomainModelDocument,
  ): boolean | Promise<boolean>;
}
export const cardinalityPresets: readonly CardinalityAST[] = [
  { min: 1, max: 1 },
  { min: 1, max: 'many' },
  { min: 0, max: 1 },
  { min: 0, max: 'many' },
];
export const cardinalityLabel = (value: CardinalityAST) =>
  `${value.min}..${value.max === 'many' ? 'N' : value.max}`;
export function nextCardinality(value?: CardinalityAST): CardinalityAST {
  const index = cardinalityPresets.findIndex(
    (preset) => preset.min === value?.min && preset.max === value.max,
  );
  return cardinalityPresets[(index + 1) % cardinalityPresets.length];
}

export type { ModelOverlay, OverlayChange } from './modelOverlay.js';
