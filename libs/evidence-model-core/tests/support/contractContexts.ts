import {
  createEmptyDomainModel,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';

export function contractModel(...ids: string[]) {
  const model = createEmptyDomainModel();
  for (const [index, id] of ids.entries()) {
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id,
        key: id,
        name: `Agreement ${index + 1}`,
        label: `合同${index + 1}`,
        rootRefs: [`${id}.agreement`],
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'contract',
        id: `${id}.agreement`,
        key: `${id}.agreement`,
        name: 'Agreement',
        label: '协议',
        contextRef: id,
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: `${id}.receipt`,
        key: `${id}.receipt`,
        name: 'Receipt',
        label: '凭证',
        contextRef: id,
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: `${id}.socket`,
        key: `${id}.socket`,
        name: 'Receipt Verification',
        label: '凭证插槽',
        contextRef: id,
      },
    );
  }
  return model;
}

export function link(
  sourceRef: string,
  targetRef: string,
  kind: RelationshipAST['kind'] = 'references',
): RelationshipAST {
  return {
    type: 'relationship',
    id: `${sourceRef}-${targetRef}`,
    label: kind,
    sourceRef,
    targetRef,
    kind,
  };
}
