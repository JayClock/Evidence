import type {
  DraftAttribute,
  EvidenceKind,
} from '@evidence-poc/evidence-schema';

/** Deterministic readers can supply a stable English name even for Chinese-only prose. */
export const draftEntityName = (id: string, name?: string): string => {
  if (name?.trim()) return name.trim();
  const slug = id.slice(id.indexOf('.') + 1);
  return (/[a-z]/i.test(slug) ? slug : id)
    .split(/[.-]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Id prefix a draft evidence gets.
 *
 * The prefix has to survive the schema id pattern, so `other_evidence` becomes
 * `evidence` here rather than leaking the underscore into an id no reader
 * accepts.
 */
export const evidenceIdPrefix = (kind: EvidenceKind): string => {
  switch (kind) {
    case 'rfp':
      return 'rfp';
    case 'proposal':
      return 'proposal';
    case 'contract':
      return 'contract';
    case 'fulfillment_request':
      return 'request';
    case 'fulfillment_confirmation':
      return 'confirmation';
    case 'other_evidence':
      return 'evidence';
  }
};

const timeAttribute = (
  role: import('@evidence-poc/evidence-schema').TimeRole,
  name: string,
  label: string,
  meaning: string,
): DraftAttribute => ({
  name,
  label,
  meaning,
  valueType: 'timestamp',
  required: true,
  keyData: true,
  timeRole: role,
});

/** Default business-time fields when constructing evidence from a blueprint. */
export const mandatoryTimeAttributes = (
  kind: EvidenceKind,
): readonly DraftAttribute[] => {
  switch (kind) {
    case 'rfp':
      return [
        timeAttribute(
          'start',
          'started_at',
          '索取开始时间',
          '权利方发起索取的业务时间',
        ),
        timeAttribute(
          'deadline',
          'expired_at',
          '索取截止时间',
          '本次索取失效的业务时间',
        ),
      ];
    case 'proposal':
      return [
        timeAttribute(
          'start',
          'started_at',
          '提案开始时间',
          '义务方形成提案的业务时间',
        ),
        timeAttribute(
          'deadline',
          'expired_at',
          '提案有效期截止时间',
          '本次提案失效的业务时间',
        ),
      ];
    case 'contract':
      return [
        timeAttribute(
          'occurrence',
          'signed_at',
          '签署时间',
          '双方形成合约关系的业务时间',
        ),
      ];
    case 'fulfillment_request':
      return [
        timeAttribute(
          'start',
          'started_at',
          '履约请求时间',
          '权利方提出履约请求的业务时间',
        ),
        timeAttribute(
          'deadline',
          'expired_at',
          '履约截止时间',
          '义务方完成履约的业务截止时间',
        ),
      ];
    case 'fulfillment_confirmation':
      return [
        timeAttribute(
          'occurrence',
          'confirmed_at',
          '履约确认时间',
          '义务方形成履约结果的业务时间',
        ),
      ];
    case 'other_evidence':
      return [
        timeAttribute(
          'occurrence',
          'created_at',
          '凭证形成时间',
          '该凭证被开具或登记的业务时间',
        ),
      ];
  }
};
