import type { VariationComparisonClass } from '@evidence/model-core';

export type VariationComparisonSide = 'base' | 'variant';
export type VariationComparisonFilter =
  | 'all'
  | Exclude<VariationComparisonClass, 'unverified'>;

interface StepTarget {
  readonly flowId: string;
  readonly stepRef: string;
}

export interface VariationComparisonSelection {
  readonly rowKey: string;
  readonly side: VariationComparisonSide;
  readonly fieldName?: string;
  readonly action?: 'glossary';
}

export interface VariationComparisonRestoreState {
  readonly baseStoryId: string;
  readonly variantStoryId: string;
  readonly filter: VariationComparisonFilter;
  readonly engineering: boolean;
  readonly expandedRowKeys: readonly string[];
  readonly expandedSystemRowKeys: readonly string[];
  readonly selected: VariationComparisonSelection;
  readonly scroll: {
    readonly rowKey: string;
    readonly offset: number;
    readonly left?: number;
  };
}

export interface VariationComparisonVisitTarget extends StepTarget {
  readonly side: VariationComparisonSide;
  readonly fieldName?: string;
  readonly variantStoryId: string;
  readonly restoreState: VariationComparisonRestoreState;
}
