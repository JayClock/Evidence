export {
  ScopeSelectionError,
  referencesOf,
  selectScope,
} from './scope/scopeSelection.js';
export {
  completenessFindings,
  completenessGaps,
  completenessIssues,
  fulfillmentResults,
  pairingGaps,
} from './scope/completeness.js';
export {
  ReadyScopeError,
  readyScope,
  type ReadyScopeReport,
} from './scope/readyScope.js';
