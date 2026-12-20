export type StoryLocationSource =
  | 'initial'
  | 'tree'
  | 'act'
  | 'favorite'
  | 'search'
  | 'command'
  | 'review'
  | 'history'
  | 'graph'
  | 'diagnostic'
  | 'receipt';

export interface StoryLocation {
  flowId: string;
  stepKey?: string;
  fieldName?: string;
  item?: { kind: 'assumption' | 'dispute'; id: string };
  source: StoryLocationSource;
  viaLabel?: string;
  engineering?: boolean;
}

export interface StoryLocationRequest extends StoryLocation {
  workspace: string;
  nonce: number;
}

export type ViewStoryConcept = (
  entityId: string,
  attribute?: string,
  location?: { flowId: string; stepKey: string },
) => void;
