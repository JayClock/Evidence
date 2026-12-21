import {
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type DomainModelDocument,
} from '@evidence/schema';

export function sliceDocumentByContext(
  document: DomainModelDocument,
  {
    contextRef,
    includeRules = true,
    includeStories = true,
  }: {
    contextRef?: string;
    includeRules?: boolean;
    includeStories?: boolean;
  } = {},
): DomainModelDocument {
  if (!contextRef)
    return includeRules && includeStories
      ? document
      : {
          ...document,
          rules: includeRules ? document.rules : [],
          readStories: includeStories ? document.readStories : [],
          stories: includeStories ? document.stories : [],
          ...(document.domainStories &&
            !includeStories && { domainStories: [] }),
          journeys: includeStories ? document.journeys : [],
        };
  const entities = document.entities.filter(
    (entity) =>
      entity.id === contextRef ||
      ('contextRef' in entity && entity.contextRef === contextRef),
  );
  const ids = new Set(entities.map(({ id }) => id));
  return {
    ...document,
    // A one-context slice does not contain a journey’s cross-context bindings.
    journeys: [],
    readStories: includeStories
      ? document.readStories.filter((s) => s.primaryContextRef === contextRef)
      : [],
    ...(document.domainStories && {
      domainStories: includeStories
        ? document.domainStories.filter(
            (story) => story.contextRef === contextRef,
          )
        : [],
    }),
    entities,
    relationships: document.relationships.filter(
      ({ sourceRef, targetRef }) => ids.has(sourceRef) && ids.has(targetRef),
    ),
    rules: includeRules
      ? document.rules.filter((rule) => rule.contextRef === contextRef)
      : [],
    stories: includeStories
      ? document.stories.filter(
          (story) =>
            story.primaryContextRef === contextRef ||
            story.steps.some(
              ({ actorRef, workObjectRef, targetActorRef, observations }) =>
                ids.has(actorRef) ||
                ids.has(workObjectRef) ||
                (targetActorRef !== undefined && ids.has(targetActorRef)) ||
                observations?.some(({ observerRef }) => ids.has(observerRef)),
            ),
        )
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
