import type { DomainModelDocument } from '../model/document.js';
import {
  expandJourney,
  JourneyLineageError,
} from '../queries/journeyLineage.js';
import { addIssue, type IssueContext, type ModelIndex } from './modelIndex.js';
import { validateStoryInstanceValues } from './validateStory.js';

export function validateJourneys(
  document: DomainModelDocument,
  outgoing: ModelIndex['outgoing'],
  ctx: IssueContext,
): void {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  for (const [index, journey] of document.journeys.entries()) {
    if (
      journey.status === 'NEEDS_REBIND' &&
      document.stories.some((s) => s.id === journey.rootStoryId)
    )
      continue;
    try {
      const { steps } = expandJourney(document, journey);
      validateStoryInstanceValues(
        steps,
        document,
        entities,
        outgoing,
        (code, path, message) =>
          addIssue(
            ctx,
            code,
            ['journeys', index, 'rootStoryId', ...path],
            message,
            journey.id,
          ),
      );
      for (const [ruleIndex, rule] of document.rules.entries()) {
        for (const [exampleIndex, example] of (
          rule.counterexamples ?? []
        ).entries()) {
          if (example.storyId !== journey.id) continue;
          if (
            steps.filter(({ step }) => step.id === example.atStepId).length !==
            1
          )
            addIssue(
              ctx,
              'rule.counterexample.unresolved',
              ['rules', ruleIndex, 'counterexamples', exampleIndex, 'atStepId'],
              `expected a unique step '${example.atStepId}' in journey '${journey.id}'`,
              rule.id,
            );
        }
      }
    } catch (error) {
      if (!(error instanceof JourneyLineageError)) throw error;
      addIssue(
        ctx,
        'journey.binding',
        ['journeys', index, ...error.path],
        error.message,
        journey.id,
      );
    }
  }
}
