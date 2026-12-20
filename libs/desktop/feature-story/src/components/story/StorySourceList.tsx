import { Button } from '@evidence/desktop-ui-kit';

export interface DomainStorySource {
  flowId: string;
  stepRef: string;
  label: string;
  fieldName?: string;
  candidate?: boolean;
}

export function StorySourceList<T extends DomainStorySource>({
  sources,
  onOpenSource,
}: {
  sources: readonly T[];
  onOpenSource: (source: T) => void;
}) {
  return (
    <ul aria-label="可追溯步骤" className="flex flex-col items-start gap-1">
      {sources.map((source) => (
        <li
          key={JSON.stringify([
            source.flowId,
            source.stepRef,
            source.fieldName,
          ])}
          className="max-w-full"
        >
          <Button
            size="xs"
            variant="outline"
            className="h-auto max-w-full whitespace-normal text-start tabular-nums"
            onClick={() => onOpenSource(source)}
          >
            {source.label}
            {source.candidate && ' · 候选字段'}
          </Button>
        </li>
      ))}
    </ul>
  );
}
