import type {
  BindKeyDataSourceInput,
  CardinalityAST,
} from '@evidence-poc/evidence-schema';
import type {
  DualOperatorCommand,
  ModelSelection,
  SelectionOperator,
} from '@evidence-poc/evidence-model-core';
import type { AgentTurnFocus } from './agentIpc.js';

export interface CanvasAiIntent {
  focus: AgentTurnFocus;
  prompt?: string;
  readOnly?: boolean;
}
export interface CanvasQuickMutatorActions {
  renameEntity(id: string, field: 'name' | 'label', value: string): boolean;
  renameRelationship(id: string, label: string): boolean;
  updateCardinality(
    input: DualOperatorCommand<'update_relationship_cardinality'>['input'],
  ): boolean;
  rebindResponsibleRole(evidenceRef: string, roleRef?: string): boolean;
  expandContextRole(id: string): void;
  applyOperator(operator: SelectionOperator): void;
  deleteSelection(selection: ModelSelection): void;
  bindKeyDataSource(input: BindKeyDataSourceInput): boolean;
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
