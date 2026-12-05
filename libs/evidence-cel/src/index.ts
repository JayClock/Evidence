// Engine
export {
  compileCelExpression,
  evaluateCelExpression,
  type CompiledCel,
} from './engine/evaluator.js';
export {
  evaluateRuleOnExample,
  type ExampleRuleInputs,
} from './engine/exampleEvaluator.js';

// Values
export { celValueToJson } from './values/codec.js';
export { validateTypedValue } from './values/validate.js';
/** @deprecated Import from '@evidence-poc/evidence-schema' directly. */
export {
  isTimestampText,
  jsonValuesEqual,
  normalizeJsonValue,
} from '@evidence-poc/evidence-schema';

// Analysis
export { type CelCandidate } from './analysis/types.js';
export {
  analyzeCelExpression,
  type CelAnalysis,
  type CelDiagnostic,
  type CelDiagnosticCode,
} from './analysis/diagnostics.js';
export { analyzeRule } from './analysis/ruleTypeCheck.js';
export {
  aliasFor,
  bindingsForAliases,
  collectCelCandidates,
  derivationRuleOf,
} from './analysis/candidates.js';

// Authoring
export {
  translateBusinessFormula,
  replaceBusinessFormulaToken,
  type BusinessFormula,
  type BusinessFormulaToken,
} from './authoring/businessFormula.js';
export {
  completionExpressionFor,
  timeoutExpressionFor,
} from './authoring/fulfillmentTemplates.js';
