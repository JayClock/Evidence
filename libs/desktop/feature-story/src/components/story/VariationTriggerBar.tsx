import { Button } from '@evidence/desktop-ui-kit';
import type { StoryReviewRequest } from '@evidence/schema';

type VariationKind = Extract<
  StoryReviewRequest,
  { kind: 'variation' }
>['variationKind'];
const options = [
  {
    kind: 'pre_contract',
    title: '加入签约前的协商',
    description: '在口头协议或直接签约之外，演练先询价、议价再签约的例子。',
  },
  {
    kind: 'roleify_and_invert_dependency',
    title: '换一种履约方式',
    description: '保留双方约定的结果，演练另一服务方或渠道如何交付同样的凭证。',
  },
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
    <div className="space-y-3">
      {variations?.length ? (
        <ul className="space-y-1">
          {variations.map(({ id, title }) => (
            <li key={id}>
              <Button size="xs" variant="outline" onClick={() => onOpen?.(id)}>
                {title} ↗
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {options.map(({ kind, title, description }) => (
        <article
          key={kind}
          className="space-y-2 rounded-lg border border-border bg-surface p-3"
        >
          <h4 className="font-semibold">{title}</h4>
          <p className="text-muted-foreground">{description}</p>
          <Button
            size="xs"
            variant="outline"
            disabled={disabled || !onChoose}
            onClick={() => onChoose?.(kind)}
          >
            用这个变化点
          </Button>
        </article>
      ))}
    </div>
  );
}
