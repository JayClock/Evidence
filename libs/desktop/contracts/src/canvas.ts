import type { CardinalityAST } from '@evidence-poc/evidence-schema';
import type {
  ModelSelection,
  FieldSourceChoice,
  SelectionOperator,
  UpdateRelationshipCardinalityInput,
} from '@evidence-poc/evidence-model-core';
import type { InquiryFocus } from './agentIpc.js';

export interface CanvasAiIntent {
  focus: InquiryFocus;
  prompt?: string;
  readOnly?: boolean;
}
export interface CanvasQuickMutatorActions {
  renameEntity(id: string, field: 'name' | 'label', value: string): boolean;
  renameRelationship(id: string, label: string): boolean;
  updateCardinality(input: UpdateRelationshipCardinalityInput): boolean;
  rebindResponsibleRole(evidenceRef: string, roleRef?: string): boolean;
  expandContextRole(id: string): void;
  applyOperator(operator: SelectionOperator): void;
  deleteSelection(selection: ModelSelection): void;
  setFieldSource(
    evidenceRef: string,
    attribute: string,
    source: FieldSourceChoice,
  ): boolean;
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
