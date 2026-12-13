import {
  isFulfillmentRequest,
  type DomainModelDocument,
} from '@evidence/schema';

/** A structurally sound contract can be drafted before its obligations are known. */
export const completenessGaps = (model: DomainModelDocument): string[] => {
  const requestContexts = new Set(
    model.entities
      .filter(isFulfillmentRequest)
      .map(({ contextRef }) => contextRef),
  );
  return model.entities.flatMap((entity) =>
    entity.category === 'context' &&
    entity.kind === 'contract' &&
    !requestContexts.has(entity.id)
      ? [
          `${entity.id}: Contract Context requires its primary Fulfillment Request before scope completion`,
        ]
      : [],
  );
};
