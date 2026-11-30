import { createElement, useId, useState, type CSSProperties } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  Badge,
  Button,
  FlowDot,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_SHORT_LABELS,
  FLOW_SEGMENT_LABELS,
} from '@evidence-poc/desktop-ui-kit';
import { storyStepRole } from '@evidence-poc/evidence-model-core';
import { canonicalStepRef } from '@evidence-poc/evidence-schema';
import type { DeliveryReviewRoute } from '@evidence-poc/desktop-contracts/delivery';
import type { FlowReviewNode } from '../../model/buildFlowReviewTree';

const evidenceTabs = { examples: '场景示例', findings: '本次变更与诊断' };

type Example = DeliveryReviewRoute['examples'][number];
const exampleRole = (example: Example) =>
  storyStepRole(example.storyKind, {
    inherited: false,
    expectedStatus: example.expectedStatus,
  });

interface ExampleFocus {
  activeStoryId: string | null;
  /** Canonical owner and step ID, also for inherited examples. */
  activeStepId: string | null;
}

function ExampleBody({
  label,
  body,
  stale,
}: {
  label: string;
  body: unknown;
  stale: boolean;
}) {
  const [notice, setNotice] = useState('');
  const text = JSON.stringify(body, null, 2);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('已复制');
    } catch {
      setNotice('复制失败，剪贴板不可用');
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1">
        <h4 className="font-semibold">{label}</h4>
        <Button
          size="xs"
          disabled={stale}
          aria-label={`复制${label}`}
          onClick={() => void copy()}
        >
          复制
        </Button>
      </div>
      <pre
        aria-label={label}
        tabIndex={0}
        className="max-h-96 overflow-auto overscroll-contain rounded-md bg-slate-800 p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-slate-100"
      >
        <code>{text}</code>
      </pre>
      {notice ? <p role="status">{notice}</p> : null}
    </div>
  );
}

function RouteExamples({
  route,
  stale,
  activeStoryId,
  activeStepId,
}: ExampleFocus & {
  route: DeliveryReviewRoute;
  stale: boolean;
}) {
  const pickerId = useId();
  const [chosen, setChosen] = useState<string | null>(null);
  const example =
    route.examples.find((e) => e.label === chosen) ??
    route.examples.find(
      (e) => canonicalStepRef(e.storyId, e.stepId) === activeStepId,
    ) ??
    route.examples.find((e) => e.storyId === activeStoryId) ??
    route.examples[0];
  if (!example)
    return <p className="text-workbench-muted">该接口尚无命名场景示例。</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1 font-medium">
        <label htmlFor={pickerId}>命名示例</label>
        <div className="flex min-w-0 items-center gap-1.5">
          <FlowDot role={exampleRole(example)} />
          <select
            id={pickerId}
            name="scenario-example"
            title={example.label}
            value={example.label}
            onChange={(e) => setChosen(e.target.value)}
            className="min-w-0 flex-1 items-center gap-1 rounded border border-workbench-border-strong bg-white px-2 py-1.5 [appearance:base-select] focus-visible:outline-2 focus-visible:outline-evidence-accent [&::picker(select)]:[appearance:base-select] [&::picker-icon]:shrink-0"
          >
            {'HTMLSelectedContentElement' in globalThis && (
              <button type="button" className="min-w-0 flex-1 text-start">
                {createElement('selectedcontent', {
                  className: 'block truncate',
                })}
              </button>
            )}
            {route.examples.map((option) => {
              const role = exampleRole(option);
              return (
                <option
                  key={option.label}
                  value={option.label}
                  className="gap-1.5 px-2 py-1 before:size-1.5 before:shrink-0 before:rounded-full before:bg-(--flow-color) before:content-[''] checked:font-semibold"
                  style={
                    {
                      '--flow-color': FLOW_HIGHLIGHT_STYLES[role],
                    } as CSSProperties
                  }
                >
                  {FLOW_KIND_SHORT_LABELS[option.storyKind]}
                  {role === 'negative' && option.storyKind !== 'negative'
                    ? ` · ${FLOW_SEGMENT_LABELS.negative}`
                    : ''}{' '}
                  · {option.expectedStatus} · {option.label}
                </option>
              );
            })}
          </select>
        </div>
      </div>
      {example.description ? (
        <p className="text-workbench-label">{example.description}</p>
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
          label={example.expectedStatus >= 400 ? '拒绝响应体' : 'HAL 响应体'}
          body={example.responseBody}
          stale={stale}
        />
      ) : example.expect && Object.keys(example.expect).length ? (
        <ExampleBody label="拒绝响应断言" body={example.expect} stale={stale} />
      ) : (
        <p className="text-workbench-muted">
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
}: ExampleFocus & {
  node: FlowReviewNode;
  stale: boolean;
  comparable: boolean;
}) {
  return (
    <aside
      aria-label="场景示例与变更"
      className="min-w-0 bg-white p-3 text-xs [overflow-wrap:anywhere] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain xl:p-4"
    >
      <Tabs.Root
        key={`${activeStoryId}:${activeStepId}`}
        defaultValue="examples"
      >
        <Tabs.List
          aria-label="接口审核证据"
          className="mb-4 flex flex-wrap gap-1 border-b border-workbench-border"
        >
          {Object.entries(evidenceTabs).map(([value, label]) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className="border-b-2 border-transparent px-2 py-2 font-medium text-workbench-muted data-[state=active]:border-evidence-accent data-[state=active]:text-evidence-accent"
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="examples">
          <RouteExamples
            key={node.route.id}
            route={node.route}
            stale={stale}
            activeStoryId={activeStoryId}
            activeStepId={activeStepId}
          />
        </Tabs.Content>
        <Tabs.Content value="findings" className="flex flex-col gap-4">
          <section>
            <h3 className="mb-2 font-semibold">
              契约变更（{node.diffChanges.length}）
            </h3>
            {node.diffChanges.length ? (
              <ul className="flex flex-col gap-2">
                {node.diffChanges.map((change, index) => (
                  <li
                    key={`${index}:${change.id}`}
                    className="border-s-2 border-workbench-border ps-2"
                  >
                    <Badge
                      variant={
                        change.level === 3
                          ? 'destructive'
                          : change.level === 2
                            ? 'role'
                            : 'secondary'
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
              <p className="text-workbench-muted">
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
                            ? 'role'
                            : 'secondary'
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
                      <p className="mt-1 text-workbench-label">
                        修复建议 · {issue.suggestion}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-workbench-muted">该接口无关联诊断。</p>
            )}
          </section>
        </Tabs.Content>
      </Tabs.Root>
    </aside>
  );
}
