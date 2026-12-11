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
      expandJourney(document, journey);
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
