import { useId, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Button,
  Collapsible,
  CollapsibleContent,
} from '@evidence/desktop-ui-kit';
import { TrialDisclosure, TrialError } from './StoryTrialControls';
import type {
  BusinessCounterexample,
  BusinessExpectation,
  BusinessRegressionResult,
  EvidenceStoryApi,
} from '@evidence/desktop-contracts/story';
import type { WhatIfHypothesis } from '@evidence/fulfillment';
import {
  readStory,
  storyQueryPolicy,
  storyReadError,
} from '../../state/storyQueries';

export type BusinessRegressionProps = {
  api: EvidenceStoryApi;
  rootPath: string;
  revision: number;
};

export const businessCounterexamplesKey = (rootPath: string) =>
  ['story-business-counterexamples', rootPath] as const;

export function describeBusinessExpectation(expected: BusinessExpectation) {
  switch (expected.kind) {
    case 'result':
      return expected.value === 'breached' ? '判定违约' : '未判定违约';
    case 'rule':
      return `规则 ${expected.ruleId} 返回 ${String(expected.value)}`;
    case 'rejection':
      return `规则 ${expected.ruleId} 拒收 ${expected.entityRef}`;
  }
}

export function BusinessHypothesisInput({
  input,
}: {
  input: WhatIfHypothesis;
}) {
  const changes = [
    ...(input.asOf ? [`推演时点 · ${input.asOf}`] : []),
    ...(input.confirmedAt ? [`确认时点 · ${input.confirmedAt}`] : []),
    ...(input.omitProofs ? ['省略佐证凭证'] : []),
    ...(input.values ? [`覆写履约申请 · ${JSON.stringify(input.values)}`] : []),
    ...Object.entries(input.downstreamValues ?? {}).map(
      ([entity, values]) => `覆写凭证 ${entity} · ${JSON.stringify(values)}`,
    ),
    ...(input.replay
      ? [
          `重放至 ${input.replay.through}`,
          `覆写步骤 ${input.replay.stepRef} · ${JSON.stringify(input.replay.values)}`,
        ]
      : []),
  ];
  return (
    <div className="wrap-anywhere">
      <p className="font-medium">推演输入</p>
      {changes.length ? (
        <ul className="list-disc ps-4">
          {changes.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">沿用故事步骤的输入。</p>
      )}
    </div>
  );
}

function Verdict({ result }: { result: BusinessRegressionResult }) {
  if (result.verdict === 'execution_failed') {
    return (
      <div className="wrap-anywhere text-destructive">
        <p>
          判定 · {result.stage === 'rule' ? '规则执行失败' : '推演执行失败'}
        </p>
        <p className="whitespace-pre-line">{result.message}</p>
      </div>
    );
  }
  return (
    <div className="wrap-anywhere">
      <p>实际结果 · {describeBusinessExpectation(result.actual)}</p>
      <p
        className={
          result.verdict === 'mismatch' ? 'text-destructive' : 'font-medium'
        }
      >
        判定 ·{' '}
        {result.verdict === 'mismatch'
          ? '与预期不符'
          : result.actual.kind === 'rejection'
            ? '拒收符合预期'
            : '符合预期'}
      </p>
    </div>
  );
}

function SavedCounterexample({
  item,
  result,
  running,
  onRun,
}: {
  item: BusinessCounterexample;
  result: BusinessRegressionResult | undefined;
  running: boolean;
  onRun: (id: string) => void;
}) {
  const { id, name, source, input, expected } = item;
  const status =
    result?.verdict === 'matched'
      ? result.actual.kind === 'rejection'
        ? '拒收符合预期'
        : '符合预期'
      : result?.verdict === 'mismatch'
        ? '与预期不符'
        : result
          ? '执行失败'
          : '待复测';
  return (
    <Collapsible className="min-w-0 rounded-control border border-border bg-surface p-1">
      <TrialDisclosure>
        <span className="min-w-0">
          {name} · {status}
        </span>
      </TrialDisclosure>
      <CollapsibleContent className="flex min-w-0 flex-col items-start gap-2 p-2">
        <div className="wrap-anywhere">
          <p className="font-medium">来源 · What-If 推演</p>
          <p>
            {source.flowTitle} · {source.entityLabel} · {source.label}
          </p>
          <p className="text-muted-foreground">
            {source.stepRef} · {source.summary}
          </p>
          {source.targetedRuleId && (
            <p className="text-muted-foreground">
              触发规则 · {source.targetedRuleId}
            </p>
          )}
        </div>
        <BusinessHypothesisInput input={input} />
        <p className="wrap-anywhere">
          预期 · {describeBusinessExpectation(expected)}
        </p>
        {result && <Verdict result={result} />}
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={running}
          aria-label={`复测 ${name}`}
          onClick={() => onRun(id)}
        >
          复测此反例
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}

function RegressionResults({
  api,
  rootPath,
  revision,
}: BusinessRegressionProps) {
  const heading = useId();
  const [results, setResults] = useState<
    ReadonlyMap<string, BusinessRegressionResult>
  >(() => new Map());
  const list = useQuery({
    ...storyQueryPolicy,
    refetchOnMount: 'always',
    queryKey: [...businessCounterexamplesKey(rootPath), revision],
    queryFn: ({ signal }) =>
      readStory(signal, () => api.counterexamples({ rootPath, revision })),
  });
  const { mutate: runCases, ...run } = useMutation({
    mutationFn: (id?: string) =>
      api.runCounterexamples({ rootPath, revision, id }),
    onMutate: (id) => {
      setResults((previous) =>
        id === undefined
          ? new Map()
          : new Map([...previous].filter(([key]) => key !== id)),
      );
    },
    onSuccess: (completed) => {
      setResults((previous) => {
        const next = new Map(previous);
        for (const result of completed) next.set(result.id, result);
        return next;
      });
    },
  });
  const matched =
    run.data?.filter(({ verdict }) => verdict === 'matched').length ?? 0;
  const failed =
    run.data?.filter(({ verdict }) => verdict === 'execution_failed').length ??
    0;
  const mismatched = (run.data?.length ?? 0) - matched - failed;
  return (
    <section
      aria-labelledby={heading}
      className="flex min-w-0 flex-col gap-2 border-t border-border pt-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4
          id={heading}
          className="text-control-md font-semibold text-foreground"
        >
          业务回归集
        </h4>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={!list.data?.length || run.isPending}
          onClick={() => runCases(undefined)}
        >
          用当前模型复测全部
        </Button>
      </div>
      {list.isFetching && <p role="status">正在读取业务反例…</p>}
      {list.isError && !list.isFetching && (
        <TrialError
          title="读取失败"
          action="重试读取"
          onRetry={() => void list.refetch()}
        >
          无法读取业务回归集 · {storyReadError(list.error)}
        </TrialError>
      )}
      {list.data?.length === 0 && (
        <p className="text-muted-foreground">
          可在 What-If 推演中保存业务反例。
        </p>
      )}
      <div role="status" className="tabular-nums empty:hidden">
        {run.isPending && '正在用当前模型复测…'}
        {run.data &&
          `复测完成 · ${matched} 项符合预期 · ${mismatched} 项与预期不符 · ${failed} 项执行失败`}
      </div>
      {run.isError && (
        <TrialError
          title="复测失败"
          action="重新复测"
          onRetry={() => runCases(run.variables)}
        >
          {storyReadError(run.error)}
        </TrialError>
      )}
      {list.data?.map((item) => (
        <SavedCounterexample
          key={item.id}
          item={item}
          result={results.get(item.id)}
          running={run.isPending}
          onRun={runCases}
        />
      ))}
    </section>
  );
}

export function BusinessRegressionSet(props: BusinessRegressionProps) {
  return (
    <RegressionResults
      key={JSON.stringify([props.rootPath, props.revision])}
      {...props}
    />
  );
}
