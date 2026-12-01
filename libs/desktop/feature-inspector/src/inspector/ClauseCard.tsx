import type { EntityAST } from '@evidence-poc/evidence-schema';
import { InspectorCard } from './InspectorCard';

export function ClauseCard({
  snippet,
}: {
  snippet: NonNullable<EntityAST['sourceSnippet']>;
}) {
  return (
    <InspectorCard title="依据条款原文" className="bg-background">
      <figure>
        <blockquote className="whitespace-pre-wrap text-secondary-foreground">
          {snippet.text}
        </blockquote>
        {snippet.locator && (
          <figcaption className="mt-1 text-muted-foreground">
            {snippet.locator}
          </figcaption>
        )}
      </figure>
    </InspectorCard>
  );
}
