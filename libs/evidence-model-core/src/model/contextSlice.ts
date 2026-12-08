import {
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

export function sliceDocumentByContext(
  document: DomainModelDocument,
  {
    contextRef,
    includeRules = true,
  }: { contextRef?: string; includeRules?: boolean } = {},
): DomainModelDocument {
  if (!contextRef) return includeRules ? document : { ...document, rules: [] };
  const entities = document.entities.filter(
    (entity) =>
      entity.id === contextRef ||
      ('contextRef' in entity && entity.contextRef === contextRef),
  );
  const ids = new Set(entities.map(({ id }) => id));
  return {
    ...document,
    entities,
    relationships: document.relationships.filter(
      ({ sourceRef, targetRef }) => ids.has(sourceRef) && ids.has(targetRef),
    ),
    rules: includeRules
      ? document.rules.filter((rule) => rule.contextRef === contextRef)
      : [],
  };
}

export function summarizeDomainModel(document: DomainModelDocument) {
  let contracts = 0;
  let fulfillments = 0;
  for (const entity of document.entities) {
    if (isContractEntity(entity)) contracts++;
    else if (isFulfillmentRequest(entity) || isFulfillmentConfirmation(entity))
      fulfillments++;
  }
  return {
    entities: document.entities.length,
    rules: document.rules.length,
    contracts,
    fulfillments,
  };
}
