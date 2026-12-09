import { useId, useState } from 'react';
import {
  Badge,
  Button,
  SelectField,
  SelectItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@evidence/desktop-ui-kit';
import { chainRunLabel, useLiveChain } from '@evidence/desktop-feature-canvas';
import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { NegativeCasesTable } from '@evidence/desktop-feature-inspector';

type Step = ChainSnapshot['steps'][number];

function Json({ value }: { value: unknown }) {
  return (
    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-2 font-mono text-[11px] whitespace-pre-wrap wrap-anywhere">
      {JSON.stringify(value ?? null, null, 2)}
    </pre>
  );
}

function Receipt({ receipt }: { receipt: CallReceipt }) {
  const id = useId();
  const drift = receipt.driftIssues ?? [];
  const checked =
    receipt.assertions.some(({ path }) => path.endsWith('schema')) ||
    drift.length > 0;
  return (
    <section
      className="flex flex-col gap-2 rounded-md border border-border bg-surface p-2"
      aria-labelledby={id}
    >
      <h3 id={id} className="font-semibold">
        运行回执
      </h3>
      <div className="flex flex-wrap gap-2" role="status">
        <Badge variant={receipt.passed ? 'success' : 'destructive'}>
          {receipt.status ?? '未收到响应'} · {receipt.durationMs} ms
        </Badge>
        <Badge
          variant={checked ? (drift.length ? 'warning' : 'success') : 'outline'}
        >
          OpenAPI 3.1 ·{' '}
          {checked
            ? drift.length
              ? `${drift.length} 项漂移`
              : '通过'
            : '未完成校验'}
        </Badge>
      </div>
      {receipt.failureDetails && (
        <p className="text-destructive">{receipt.failureDetails}</p>
      )}
      {receipt.assertions
        .filter(({ passed }) => !passed)
        .map(({ path, expected, actual }, index) => (
          <p
            key={`${path}-${index}`}
            className="wrap-anywhere text-destructive"
          >
            {path}：预期 {JSON.stringify(expected) ?? '无'}，实际{' '}
            {JSON.stringify(actual) ?? '无'}
          </p>
        ))}
      {drift.map(({ path, message }, index) => (
        <p key={index} className="wrap-anywhere text-warning">
          {path} {message}
        </p>
      ))}
      {!!Object.keys(receipt.captures).length && (
        <details>
          <summary>捕获变量</summary>
          <Json value={receipt.captures} />
        </details>
      )}
      {receipt.body !== undefined && (
        <details>
          <summary>响应 JSON</summary>
          <Json value={receipt.body} />
        </details>
      )}
    </section>
  );
}

function RequestUrl({ step }: { step: Step }) {
  return (
    <TooltipProvider>
      <code
        className="min-w-0 flex-1 wrap-anywhere"
        aria-label="请求 URL"
        title={step.url}
      >
        {step.path.split(/(\{[^}]+\})/g).map((part, i) => {
          const variable = step.variables[part.slice(1, -1)];
          if (!variable || !part.startsWith('{')) return part;
          return (
            <Tooltip key={i}>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  className="rounded bg-dev-accent/10 px-1 font-semibold text-dev-accent focus-visible:outline-2"
                >
                  {variable.value === undefined ? part : String(variable.value)}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {part} ← {variable.ref ?? variable.capture} {variable.path}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </code>
    </TooltipProvider>
  );
}

function StepTabs({
  step,
  analysis,
}: {
  step: Step;
  analysis: LiveDeliveryPreview;
}) {
  const chain = useLiveChain();
  const [role, setRole] = useState(step.roleRef);
  const cases = Object.values(analysis.preview.negativeDefenses)
    .flatMap((items) => items ?? [])
    .filter(({ id }) => step.caseIds.includes(id));
  const forms = chain.snapshot?.format === 'hal-forms';
  const nav = step.navigation;
  const relation =
    nav.kind === 'follow-hal'
      ? nav.rel
      : nav.kind === 'follow-template'
        ? `_templates.${nav.key}`
        : nav.kind === 'follow-location'
          ? 'Location'
          : null;
  const roleName =
    step.allowedRoles.find(({ ref }) => ref === role)?.label ?? role;
  return (
    <Tabs defaultValue="positive" className="flex min-w-0 flex-col gap-2">
      <TabsList
        variant="underline"
        aria-label="联调用例"
        className="w-full whitespace-nowrap"
      >
        <TabsTrigger value="positive">正向请求</TabsTrigger>
        <TabsTrigger value="negative">负向用例 {cases.length}</TabsTrigger>
      </TabsList>
      <TabsContent value="positive" className="flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-md border border-dev-border bg-surface p-2">
          <Badge variant="info">{step.method}</Badge>
          <RequestUrl step={step} />
          <Button
            size="xs"
            className="shrink-0"
            disabled={!step.url || chain.busy}
            onClick={() => chain.invoke([{ stepRef: step.ref, roleRef: role }])}
          >
            {chainRunLabel(!!step.receipt)}
          </Button>
        </div>
        {step.url ? (
          <code className="wrap-anywhere text-muted-foreground">
            {step.url}
          </code>
        ) : (
          <p className="text-muted-foreground">
            未到达：等待上游返回可用的链接或表单。
          </p>
        )}
        {relation && (
          <p className="wrap-anywhere text-muted-foreground">
            {nav.kind !== 'entry' && nav.fromStepRef} → <code>{relation}</code>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">调用身份</span>
          {step.allowedRoles.length > 1 ? (
            <SelectField
              size="xs"
              aria-label="调用身份"
              value={role}
              onValueChange={(ref) => {
                setRole(ref);
                chain.setRole(step.ref, ref);
              }}
              disabled={chain.busy}
            >
              {step.allowedRoles.map(({ ref, label }) => (
                <SelectItem key={ref} value={ref}>
                  {label}
                </SelectItem>
              ))}
            </SelectField>
          ) : (
            <Badge variant="outline">
              {step.allowedRoles.length === 1 ? roleName : '无需角色'}
            </Badge>
          )}
          {step.callback && <Badge variant="info">回调角色</Badge>}
        </div>
        {step.method === 'POST' && (
          <section className="flex flex-col gap-2" aria-label="请求体">
            <h3 className="font-semibold">
              {forms ? '表单字段' : 'JSON 请求体'}
            </h3>
            {forms ? (
              <>
                <dl className="grid grid-cols-2 gap-1 rounded-md border border-border bg-surface p-2">
                  {Object.keys(step.inputs).length ? (
                    Object.entries(step.inputs).map(([key, value]) => (
                      <div
                        key={key}
                        className="col-span-2 grid grid-cols-2 gap-2"
                      >
                        <dt className="wrap-anywhere font-mono">{key}</dt>
                        <dd className="wrap-anywhere">
                          {JSON.stringify(value)}
                        </dd>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-2 text-muted-foreground">
                      无入参
                    </div>
                  )}
                </dl>
                <details>
                  <summary>查看 JSON 源码</summary>
                  <Json value={step.inputs} />
                </details>
              </>
            ) : (
              <Json value={step.inputs} />
            )}
          </section>
        )}
        {step.receipt && <Receipt receipt={step.receipt} />}
      </TabsContent>
      <TabsContent value="negative" className="flex flex-col gap-2">
        <NegativeCasesTable
          cases={cases}
          receipts={chain.snapshot?.caseReceipts}
          busy={chain.busy}
          onRun={(ids) =>
            chain.invoke(ids.map((caseId) => ({ stepRef: step.ref, caseId })))
          }
          renderReceipt={(receipt) => <Receipt receipt={receipt} />}
        />
      </TabsContent>
    </Tabs>
  );
}

export function ChainStepDrawer({
  analysis,
  flowId,
  chooseFlow,
  step,
}: {
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  step?: Step;
}) {
  const chain = useLiveChain();
  return (
    <section
      aria-label="链式联调"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 text-xs"
    >
      {!!analysis?.storyFlows.length && (
        <SelectField
          size="xs"
          aria-label="联调业务流"
          value={flowId ?? ''}
          onValueChange={chooseFlow}
        >
          {analysis.storyFlows.map(({ storyId, title, kind }) => (
            <SelectItem key={storyId} value={storyId}>
              {kind === 'breach_branch' ? '违约 · ' : ''}
              {title}
            </SelectItem>
          ))}
        </SelectField>
      )}
      {chain.error && (
        <p role="alert" className="text-destructive">
          {chain.error}
        </p>
      )}
      {chain.busy && !chain.snapshot && (
        <p role="status" className="text-muted-foreground">
          正在启动联调会话…
        </p>
      )}
      {!chain.enabled ? (
        <p className="text-muted-foreground">
          等待最新交付预览，或结束模型复核后再联调。
        </p>
      ) : step && analysis ? (
        <StepTabs
          key={`${flowId}/${step.ref}`}
          step={step}
          analysis={analysis}
        />
      ) : !chain.busy && !chain.error ? (
        <p className="text-muted-foreground">
          {flowId
            ? '请选择链路上的对象。'
            : '请先创建并绑定业务故事，再运行链式联调。'}
        </p>
      ) : null}
    </section>
  );
}
