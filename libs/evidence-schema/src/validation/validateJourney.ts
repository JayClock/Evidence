import type { RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../model/document.js';
import {
  expandJourney,
  JourneyLineageError,
} from '../queries/journeyLineage.js';
import { addIssue } from './modelIndex.js';

export function validateJourneys(
  document: DomainModelDocument,
  ctx: RefinementCtx,
): void {
  for (const [index, journey] of document.journeys.entries()) {
    try {
      const { steps } = expandJourney(document, journey);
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
