import { isDeepStrictEqual } from 'node:util';
import {
  EntityIdSchema,
  isEvidenceEntity,
  isPartyRole,
} from '@evidence/schema';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import type { CaseChecks } from './caseChecks.js';

export function checkContractNotice(
  {
    beforeDocument: before,
    finalDocument: after,
    turnSnapshots,
  }: EvidenceMetadata,
  expected: NonNullable<CaseChecks['contractNotice']>,
) {
  const scope: string[] = [];
  const fields: string[] = [];
  const contract = before.entities.find((e) => e.key === expected.contractKey);
  const role = before.entities.find((e) => e.key === expected.roleKey);
  const notice = after.entities.find((e) => e.key === expected.key);
  if (turnSnapshots[0] && !isDeepStrictEqual(turnSnapshots[0].document, before))
    scope.push('contractNotice: the discussion changed the model');
  if (
    !isEvidenceEntity(notice) ||
    notice.kind !== 'other_evidence' ||
    notice.stage !== 'fulfillment' ||
    !EntityIdSchema.safeParse(notice.id).success ||
    before.entities.some((e) => e.id === notice.id || e.key === expected.key)
  ) {
    scope.push('contractNotice: expected one new supporting document');
    return { scope, fields, noticeId: undefined };
  }
  if (
    !isEvidenceEntity(contract) ||
    contract.kind !== 'contract' ||
    notice.contextRef !== contract.contextRef ||
    !isPartyRole(role) ||
    role.contextRef !== notice.contextRef ||
    notice.responsibleRoleRef !== role.id
  )
    scope.push('contractNotice: wrong contract context or responsible role');

  const link = after.relationships.find(
    (edge) =>
      edge.kind === 'references' &&
      edge.sourceRef === notice.id &&
      edge.targetRef === contract?.id,
  );
  if (link?.targetCardinality?.min !== 1 || link.targetCardinality.max !== 1)
    scope.push('contractNotice: expected a reference to exactly one order');

  // Removing the authorized additions must recover the entire original model.
  const rest = {
    ...after,
    entities: after.entities.filter((e) => e !== notice),
    relationships: after.relationships.filter((edge) => edge !== link),
  };
  if (!isDeepStrictEqual(rest, before))
    scope.push('contractNotice: changes outside the authorized notice');

  if (notice.name !== expected.name) fields.push('noticeFields: wrong name');
  const id = notice.attributes?.find((a) => a.name === 'id');
  if (id?.valueType !== 'id' || !id.required)
    fields.push('noticeFields: expected a required instance ID');
  const time = notice.attributes?.find((a) => a.name === 'created_at');
  if (
    time?.valueType !== 'timestamp' ||
    !time.required ||
    time.timeRole !== 'occurrence' ||
    time.source?.kind !== 'fact'
  )
    fields.push('noticeFields: expected receipt time as an occurrence fact');
  return { scope, fields, noticeId: notice.id };
}
