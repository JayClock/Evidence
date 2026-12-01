import { useMemo } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import {
  inspectModelHealth,
  isBusinessStory,
} from '@evidence-poc/evidence-model-core';
import { isContractContext } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { InspectorCard, paneClass } from './InspectorCard';

export function BusinessOverviewPane({
  graph,
  onPlayStory,
}: Pick<RightInspectorProps, 'graph' | 'onPlayStory'>) {
  const { issues } = useMemo(() => inspectModelHealth(graph), [graph]);
  const contexts = graph.entities().filter(isContractContext);
  const stories = graph.document.stories.filter(isBusinessStory);
  return (
    <div className={paneClass}>
      <InspectorCard
        title={`合同上下文（${contexts.length}）`}
        className="bg-background"
      >
        {contexts.length === 0 && <p>尚未建立合同上下文</p>}
        <ul className="list-disc pl-4">
          {contexts.map((context) => {
            const roles = graph
              .rootContractOf(context.id)
              ?.roleRefs?.flatMap((id) => graph.getEntity(id)?.label ?? []);
            return (
              <li key={context.id}>
                {context.label}
                {roles?.length ? ` · ${roles.join(' / ')}` : ''}
              </li>
            );
          })}
        </ul>
      </InspectorCard>
      <InspectorCard title="核心业务故事">
        {stories.length === 0 && <p>尚未记录业务故事</p>}
        <ul className="flex flex-col gap-1">
          {stories.map((story) => (
            <li key={story.id}>
              <Button
                variant="ghost"
                size="sm"
                className="h-auto w-full justify-between bg-background py-1.5 text-left whitespace-normal"
                disabled={!onPlayStory}
                onClick={() => onPlayStory?.(story.id)}
              >
                <span>
                  <span aria-hidden="true">
                    {story.kind === 'primary' ? '▶' : '⑂'}{' '}
                  </span>
                  {story.title}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {story.kind === 'primary'
                    ? `${story.steps.length} 步`
                    : '分支'}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </InspectorCard>
      <InspectorCard
        title={`待业务澄清事项（${issues.length}）`}
        className={
          issues.length
            ? 'border-warning-border bg-warning-subtle'
            : 'border-success-border bg-success-subtle'
        }
      >
        {issues.length ? (
          <ul className="flex list-disc flex-col gap-1 pl-4">
            {issues.map((issue) => (
              <li key={issue.id}>
                {issue.message} {issue.question}
              </li>
            ))}
          </ul>
        ) : (
          <p>当前没有待澄清事项</p>
        )}
      </InspectorCard>
    </div>
  );
}
