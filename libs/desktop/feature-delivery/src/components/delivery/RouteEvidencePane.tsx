import { deliveryOccurrenceExample as contractExample } from '@evidence/acceptance-compiler';
import { useId, useState } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  ACCEPTANCE_STATUS_LABELS,
  SelectField,
  SelectItem,
  Badge,
  FlowDot,
  FLOW_KIND_TO_ROLE,
  STORY_ROLE_BADGES,
} from '@evidence/desktop-ui-kit';
import { storyStepRole } from '@evidence/model-core';
import { canonicalStepRef } from '@evidence/schema';
import type {
  DeliveryReviewRoute,
  DeliveryStoryStepBinding,
} from '@evidence/desktop-contracts/delivery';
import type { FlowReviewNode } from '../../model/buildFlowReviewTree';
import type { RouteNegativeCase } from '@evidence/desktop-contracts/delivery';
import { ExampleBody } from './ExampleBody';
import { NegativeCaseEvidence } from './RouteNegativeChecks';

const evidenceTabs = { examples: '场景示例', findings: '本次变更与诊断' };

type Example = DeliveryReviewRoute['examples'][number];
const exampleRole = (example: Example) =>
  storyStepRole(example.storyKind, {
    origin: 'local',
  });

interface ExampleFocus {
  activeStoryId: string | null;
  /** Canonical owner and step ID, also for inherited examples. */
  activeStepId: string | null;
}

function RouteExamples({
  route,
  stale,
  activeStoryId,
  activeStepId,
  authoredStepRef,
  exactInstance,
  exampleLabel,
  onExampleChange,
}: ExampleFocus & {
  route: DeliveryReviewRoute;
  stale: boolean;
  authoredStepRef?: string;
  exactInstance?: boolean;
  exampleLabel?: string;
  onExampleChange?: (label: string) => void;
}) {
  const pickerId = useId();
  const [localLabel, setLocalLabel] = useState<string>();
  const chosen = onExampleChange ? exampleLabel : localLabel;
  const instance = contractExample(route, activeStepId, authoredStepRef);
  const example = exactInstance
    ? instance
    : (route.examples.find((e) => e.label === chosen) ??
      instance ??
      (activeStepId === null
        ? (route.examples.find((e) => e.storyId === activeStoryId) ??
          route.examples[0])
        : undefined));
  if (!example)
    return (
      <p className="text-muted-foreground">
        {exactInstance
          ? '此调用实例尚无命名场景示例。'
          : '该接口尚无命名场景示例。'}
      </p>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1 font-medium">
        {exactInstance ? (
          <p>
            命名示例 · <code>{example.label}</code>
          </p>
        ) : (
          <label htmlFor={pickerId}>命名示例</label>
        )}
        {!exactInstance && (
          <div className="flex min-w-0 items-center gap-1.5">
            <SelectField
              size="xs"
              id={pickerId}
              name="scenario-example"
              title={example.label}
              value={example.label}
              onValueChange={onExampleChange ?? setLocalLabel}
              className="min-w-0 flex-1"
            >
              {route.examples.map((option) => {
                const role = exampleRole(option);
                return (
                  <SelectItem key={option.label} value={option.label}>
                    <span className="inline-flex max-w-full items-center gap-1.5">
                      <FlowDot role={role} />
                      <span className="truncate">
                        {
                          STORY_ROLE_BADGES[FLOW_KIND_TO_ROLE[option.storyKind]]
                            .label
                        }{' '}
                        · {option.expectedStatus} · {option.label}
                      </span>
                    </span>
                  </SelectItem>
                );
              })}
            </SelectField>
          </div>
        )}
      </div>
      {example.description ? (
        <p className="text-secondary-foreground">{example.description}</p>
      ) : null}
      {example.requestBody ? (
        <ExampleBody
          key={`request:${example.label}`}
          label="请求体"
          body={example.requestBody}
          stale={stale}
        />
      ) : null}
      {example.responseBody !== undefined ? (
        <ExampleBody
          key={`response:${example.label}`}
          label="HAL 响应体"
          body={example.responseBody}
          stale={stale}
        />
      ) : example.expect && Object.keys(example.expect).length ? (
        <ExampleBody label="响应断言" body={example.expect} stale={stale} />
      ) : (
        <p className="text-muted-foreground">
          预期 HTTP {example.expectedStatus}，该步骤未声明响应体。
        </p>
      )}
    </div>
  );
}

export function RouteEvidencePane({
  node,
  stale,
  comparable,
  activeStoryId,
  activeStepId,
  journeyStep,
  acceptanceStatus,
  negativeCase,
  exactInstance,
  exampleLabel,
  onExampleChange,
  tab,
  onTabChange,
  prerequisitesExpanded,
  onPrerequisitesExpanded,
}: ExampleFocus & {
  negativeCase: RouteNegativeCase | undefined;
  node: FlowReviewNode;
  stale: boolean;
  comparable: boolean;
  journeyStep?: DeliveryStoryStepBinding;
  acceptanceStatus?: keyof typeof ACCEPTANCE_STATUS_LABELS;
  exactInstance?: boolean;
  exampleLabel?: string;
  onExampleChange?: (label: string) => void;
  tab?: string;
  onTabChange?: (tab: string) => void;
  prerequisitesExpanded?: boolean;
  onPrerequisitesExpanded?: (expanded: boolean) => void;
}) {
  const badge = acceptanceStatus && ACCEPTANCE_STATUS_LABELS[acceptanceStatus];
  return (
    <aside
      aria-label="场景示例与变更"
      className="min-w-0 bg-background p-3.5 text-xs [overflow-wrap:anywhere] @min-[60rem]/delivery-main:p-4"
    >
      {journeyStep && (
        <section
          aria-label="业务依据"
          className="mb-3 grid gap-1 border-b border-border pb-3"
        >
          <h3 className="font-semibold">业务依据</h3>
          <p>
            第 {journeyStep.sequence} 步 · {journeyStep.activity}《
            {journeyStep.workObjectLabel}》
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {journeyStep.prerequisiteAlias && (
              <Badge variant="outline">{journeyStep.prerequisiteAlias}</Badge>
            )}
            {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
            <span className="text-muted-foreground">
              {journeyStep.actorLabel} · HTTP {journeyStep.expectedStatus}
            </span>
          </div>
        </section>
      )}
      <Tabs
        key={`${activeStoryId}:${activeStepId}:${negativeCase?.id}`}
        defaultValue="examples"
        value={tab}
        onValueChange={onTabChange}
      >
        <TabsList
          variant="underline"
          aria-label="接口审核证据"
          className="mb-4 flex flex-wrap gap-1 border-b border-border"
        >
          {Object.entries(evidenceTabs).map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="border-b-2 border-transparent px-2 py-2 font-medium text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-primary"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="examples">
          {negativeCase ? (
            <NegativeCaseEvidence
              item={negativeCase}
              stale={stale}
              prerequisitesExpanded={prerequisitesExpanded}
              onPrerequisitesExpanded={onPrerequisitesExpanded}
            />
          ) : (
            <RouteExamples
              key={node.route.id}
              route={node.route}
              stale={stale}
              activeStoryId={activeStoryId}
              activeStepId={activeStepId}
              authoredStepRef={
                journeyStep &&
                canonicalStepRef(journeyStep.storyId, journeyStep.stepId)
              }
              exactInstance={exactInstance}
              exampleLabel={exampleLabel}
              onExampleChange={onExampleChange}
            />
          )}
        </TabsContent>
        <TabsContent value="findings" className="flex flex-col gap-4">
          <section>
            <h3 className="mb-2 font-semibold">
              契约变更（{node.diffChanges.length}）
            </h3>
            {node.diffChanges.length ? (
              <ul className="flex flex-col gap-2">
                {node.diffChanges.map((change, index) => (
                  <li
                    key={`${index}:${change.id}`}
                    className="border-s-2 border-border ps-2"
                  >
                    <Badge
                      variant={
                        change.level === 3
                          ? 'destructive'
                          : change.level === 2
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {change.level === 3
                        ? 'ERR'
                        : change.level === 2
                          ? 'WARN'
                          : 'INFO'}
                    </Badge>{' '}
                    <code>{change.id}</code>
                    <p>{change.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                {comparable
                  ? '该接口无契约变更。'
                  : '当前模型与会话基线无法比较。'}
              </p>
            )}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">
              关联诊断（{node.issues.length}）
            </h3>
            {node.issues.length ? (
              <ul className="flex flex-col gap-2">
                {node.issues.map((issue) => (
                  <li key={issue.issueId}>
                    <Badge
                      variant={
                        issue.severity === 'block'
                          ? 'destructive'
                          : issue.severity === 'warn'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {
                        { block: '阻断', warn: '警告', info: '提示' }[
                          issue.severity
                        ]
                      }
                    </Badge>{' '}
                    <code>{issue.code}</code>
                    <p>{issue.message}</p>
                    {issue.suggestion ? (
                      <p className="mt-1 text-secondary-foreground">
                        修复建议 · {issue.suggestion}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">该接口无关联诊断。</p>
            )}
          </section>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
