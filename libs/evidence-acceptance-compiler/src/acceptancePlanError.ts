export class AcceptancePlanError extends Error {
  constructor(
    readonly code:
      | 'KIND'
      | 'SHAPE'
      | 'SNAPSHOT'
      | 'REFERENCE'
      | 'BINDING'
      | 'PROVENANCE'
      | 'OBLIGATION',
    detail: string,
  ) {
    super(`ACCEPTANCE_PLAN_${code}: ${detail}`);
  }
}
