/** Graph-level entity placement failures shared by validation and mutations. */
export type EntityPlacementCode =
  | 'entity.shape'
  | 'entity.contextRef.missing'
  | 'entity.contextRef.unresolved'
  | 'entity.contextRef.notContext'
  | 'entity.roleContext.kind'
  | 'entity.responsibleRole.unresolved'
  | 'entity.responsibleRole.notPartyRole'
  | 'entity.responsibleRole.foreign'
  | 'entity.roleRefs.count'
  | 'entity.roleRefs.unresolved'
  | 'entity.roleRefs.notPartyRole'
  | 'entity.roleRefs.foreign'
  | 'entity.evidenceContext.kind'
  | 'entity.participantParty.contextKind'
  | 'entity.preContract.entryPlacement';

/** Machine-readable identifiers for every static FM finding. */
export type ValidationCode =
  | EntityPlacementCode
  | 'readStory.invalid'
  | 'domainStory.invalid'
  | 'entity.domainHierarchy.unrooted'
  | 'document.shape'
  | 'manifest.field'
  | 'manifest.entryContextRef'
  | 'collection.item'
  | 'id.invalid'
  | 'id.duplicate'
  | 'key.duplicate'
  | 'name.missing'
  | 'label.missing'
  | 'entity.category'
  | 'entity.kind'
  | 'entity.unknownField'
  | 'entity.contextRef.forbidden'
  | 'entity.contextRoots.contractCount'
  | 'entity.contextRoots.foreign'
  | 'entity.contextRoots.required'
  | 'entity.contractRoot.required'
  | 'entity.fulfillmentPair.required'
  | 'entity.fulfillmentContract.required'
  | 'entity.channelEntry.subject'
  | 'entity.channelRound.unreachable'
  | 'relationship.breachFlow.invalid'
  | 'relationship.breachFlow.cycle'
  | 'entity.roleResponsibility.forbidden'
  | 'entity.domainHierarchy.cycle'
  | 'entity.domainHierarchy.ambiguousParent'
  | 'role.capability.forbidden'
  | 'role.capability.required'
  | 'role.capability.duplicate'
  | 'role.capability.storyStateChange'
  | 'attribute.capabilitySource.conflict'
  | 'attribute.capabilitySource.role'
  | 'attribute.capabilitySource.unlinked'
  | 'attribute.capabilitySource.unresolved'
  | 'attribute.capabilitySource.type'
  | 'attribute.shape'
  | 'attribute.source'
  | 'attribute.name'
  | 'attribute.duplicate'
  | 'attribute.derivedByRuleRef.unresolved'
  | 'attribute.time.nonCanonicalName'
  | 'attribute.time.notKeyTimestamp'
  | 'relationship.shape'
  | 'relationship.endpoint.unresolved'
  | 'relationship.breachRuleRef'
  | 'relationship.self'
  | 'relationship.cardinality'
  | 'relationship.contractPair'
  | 'relationship.playsRole.endpoints'
  | 'relationship.playsRole.duplicate'
  | 'relationship.playsRole.momentOnly'
  | 'relationship.fulfillment.sameResponsibleRole'
  | 'relationship.references.endpoints'
  | 'relationship.references.crossContext'
  | 'relationship.negotiation.cycle'
  | 'relationship.signs.duplicate'
  | 'relationship.signs.endpoints'
  | 'relationship.signs.crossContext'
  | 'relationship.signing.nonTerminal'
  | 'journey.shape'
  | 'journey.binding'
  | 'story.shape'
  | 'story.fork'
  | 'story.reference'
  | 'story.dependency'
  | 'story.value'
  | 'story.input.required'
  | 'story.observation.required'
  | 'story.reviewReference'
  | 'rule.counterexample.unresolved'
  | 'rule.shape'
  | 'rule.contextRef.unresolved'
  | 'rule.resultType'
  | 'rule.target.forbidden'
  | 'rule.trigger.required'
  | 'rule.trigger.forbidden'
  | 'rule.trigger.invalidEvent'
  | 'rule.trigger.unresolved'
  | 'rule.trigger.requestRequired'
  | 'rule.trigger.requestForbidden'
  | 'rule.target.required'
  | 'rule.target.unresolved'
  | 'rule.binding.unresolved'
  | 'rule.binding.noSource'
  | 'rule.duplicate'
  | 'rule.derivation.mismatch'
  | 'rule.derivation.context';

export interface ValidationIssue {
  code: ValidationCode;
  /** JSON-pointer-like location such as `entities[3].attributes[1].name`. */
  path: string;
  message: string;
  /** Stable id of the object that owns the finding, when one exists. */
  objectId?: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  warnings?: ValidationIssue[];
}

export interface IssueInput {
  code: ValidationCode;
  path: string;
  message: string;
  objectId?: string;
}

export function createIssue(input: IssueInput): ValidationIssue {
  const issue: ValidationIssue = {
    code: input.code,
    path: input.path,
    message: input.message,
  };

  if (input.objectId !== undefined) {
    issue.objectId = input.objectId;
  }

  return issue;
}

export function issueKey(issue: ValidationIssue): string {
  return `${issue.code}\u0000${issue.path}\u0000${issue.message}`;
}

export function dedupeIssues(
  issues: readonly ValidationIssue[],
): ValidationIssue[] {
  const seen = new Set<string>();
  const result: ValidationIssue[] = [];

  for (const issue of issues) {
    const key = issueKey(issue);

    if (!seen.has(key)) {
      seen.add(key);
      result.push(issue);
    }
  }

  return result;
}

export function formatIssue(issue: ValidationIssue): string {
  return `${issue.path}: [${issue.code}] ${issue.message}`;
}

/** Thrown by {@link assertValidDomainModel} when static checks fail. */
export class DomainModelValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    const [first] = issues;
    super(
      first === undefined
        ? 'Domain model is invalid.'
        : `${issues.length} domain model issue(s); first: ${formatIssue(first)}`,
    );
    this.name = 'DomainModelValidationError';
    this.issues = [...issues];
  }
}
