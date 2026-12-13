import { Button } from '@evidence/desktop-ui-kit';
import type { StoryReviewRequest } from '@evidence/schema';

type VariationKind = Extract<
  StoryReviewRequest,
  { kind: 'variation' }
>['variationKind'];
const options = [
  { kind: 'pre_contract', title: '加入签约前的协商' },
  { kind: 'roleify_and_invert_dependency', title: '换一种履约方式' },
] as const;

export function VariationTriggerBar({
  onChoose,
  disabled,
  variations,
  onOpen,
}: {
  onChoose?: (kind: VariationKind) => void;
  disabled?: boolean;
  variations?: readonly { id: string; title: string }[];
  onOpen?: (id: string) => void;
}) {
  return (
    <div className="space-y-2 pt-2">
      {variations?.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {variations.map(({ id, title }) => (
            <li key={id} className="max-w-full">
              <Button
                size="xs"
                variant="secondary"
                className="max-w-full"
                title={title}
                disabled={!onOpen}
                onClick={() => onOpen?.(id)}
              >
                <span className="truncate">{title}</span>
                <span aria-hidden="true">↗</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {options.map(({ kind, title }) => (
          <Button
            key={kind}
            size="xs"
            variant="outline"
            disabled={disabled || !onChoose}
            onClick={() => onChoose?.(kind)}
          >
            {title}
          </Button>
        ))}
      </div>
    </div>
  );
}
