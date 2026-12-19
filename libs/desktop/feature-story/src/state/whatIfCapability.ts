import {
  type WhatIfTrigger,
  type WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';

export const hasWhatIfBreach = (evaluation?: WhatIfTriggerEvaluation) =>
  evaluation?.breached === true;

export type WhatIfCapability =
  | { readonly status: 'not_applicable' }
  | { readonly status: 'story_only' }
  | {
      readonly status: 'eligible';
      readonly triggers: readonly WhatIfTrigger[];
    };
