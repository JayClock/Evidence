import { useState, type ReactNode } from 'react';
import { hashKey, useQuery } from '@tanstack/react-query';
import type {
  ImplementationContextView,
  InteractionSourceSummary,
} from '@evidence/acceptance-compiler/implementation';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import {
  implementationAudienceSchema,
  type ImplementationQuery,
} from '@evidence/delivery-contracts';
import type { DeliveryHubController } from '../../state/useDeliveryHub';

const labels = {
  full: '完整',
  frontend: '前端',
  backend: '后端',
  testing: '测试',
} as const;

const responsibilityLabels = {
  client: '客户端',
  service: '服务端',
  verification: '验收',
};
const sourceLabels = {
  model: '模型',
  story: '业务流',
  acceptance: 'HTTP 验收',
  implementation: '实现计划',
};
const inputSourceLabels = {
  user: '用户输入',
  context: '当前上下文',
  resource: '关联资源',
  service: '服务端',
};
const outcomeLabels = {
  accepted: '已接受 · 可读结果',
  rejected: '已拒绝',
  pending: '待完成',
  terminal: '终态',
};

type Reader = NonNullable<DeliveryHubController['implementationContext']>;
type AvailableView = Extract<
  ImplementationContextView,
  { status: 'available' }
>;
type Audience = keyof typeof labels;

function ContextList({
  title,
  empty,
  children,
}: {
  title: string;
  empty?: string;
  children: ReactNode[];
}) {
  if (!children.length && !empty) return null;
  return (
    <section>
      <h3 className="font-semibold">{title}</h3>
      {children.length ? (
        <ul className="mt-1 list-disc ps-4">{children}</ul>
      ) : (
        <p className="text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

function FrontendCalls({
  data,
}: {
  data: Extract<AvailableView, { audience: 'frontend' }>['data'];
}) {
  const relations = new Map<string, string[]>();
  for (const { sourceRouteId, kind, rel } of data.navigation) {
    const label = `${kind === 'action' ? '动作' : '链接'} ${rel}`;
    const existing = relations.get(sourceRouteId);
    if (existing) existing.push(label);
    else relations.set(sourceRouteId, [label]);
  }
  return (
    <ContextList title="调用与查阅">
      {[...data.operations, ...data.supportingReads].map((route) => {
        const links = relations.get(route.routeId);
        return (
          <li key={route.routeId} className="pb-1">
            <code>
              {route.method} {route.path}
            </code>{' '}
            · {route.operationId}
            {route.allowedRoles.length > 0 ? (
              <p>允许角色 · {route.allowedRoles.join('、')}</p>
            ) : null}
            {links ? (
              <p>HAL 关系（以实际响应为准） · {links.join('、')}</p>
            ) : null}
          </li>
        );
      })}
    </ContextList>
  );
}

function AvailableContext({ view }: { view: AvailableView }) {
  const sources = new Map<string, InteractionSourceSummary>();
  for (const items of [view.tasks, view.interactions]) {
    for (const item of items) {
      for (const source of item.sources) {
        const key = JSON.stringify([source.kind, source.ref, source.pointer]);
        sources.set(key, source);
      }
    }
  }

  return (
    <>
      <ContextList title="关联任务" empty="当前视角没有关联任务。">
        {view.tasks.map((task) => (
          <li key={task.taskId} className="pb-1">
            <p>
              {responsibilityLabels[task.responsibility]} · {task.objective}
            </p>
            {task.completionCriteria.length > 0 ? (
              <p className="text-muted-foreground">
                完成条件 · {task.completionCriteria.join('、')}
              </p>
            ) : null}
          </li>
        ))}
      </ContextList>
      {view.audience === 'frontend' ? <FrontendCalls data={view.data} /> : null}
      <ContextList title="业务调用" empty="当前视角没有关联调用。">
        {view.interactions.map((interaction) => (
          <li key={interaction.interactionId} className="pb-1">
            <p className="font-medium">{interaction.intent}</p>
            <p className="text-muted-foreground">
              动作 · {interaction.action} 角色 ·{' '}
              {interaction.roleRefs.join('、')}
            </p>
            {interaction.occurrences.map(({ flowId, occurrenceId }) => (
              <p key={JSON.stringify([flowId, occurrenceId])}>
                实例 ·{' '}
                <code>
                  {flowId} / {occurrenceId}
                </code>
              </p>
            ))}
            {interaction.prerequisites.length > 0 ? (
              <p>前置条件 · {interaction.prerequisites.join('、')}</p>
            ) : null}
            {interaction.inputs.map((input) => (
              <p key={input.fieldRef}>
                {input.writable ? '输入' : '禁填'} · {input.fieldRef} ·{' '}
                {inputSourceLabels[input.source]}
                {input.requiredWhen ? ` · ${input.requiredWhen}` : null}
                {input.required && !input.requiredWhen ? ' · 必填' : null}
                {input.forbiddenReason ? ` · ${input.forbiddenReason}` : ''}
              </p>
            ))}
            {interaction.outcomes.map((outcome) => (
              <p
                key={JSON.stringify([
                  outcome.kind,
                  outcome.factRef,
                  outcome.waitFor,
                ])}
              >
                {outcomeLabels[outcome.kind]} · {outcome.factRef}
                {outcome.waitFor ? ` · 等待 ${outcome.waitFor}` : ''}
              </p>
            ))}
            {interaction.failures.map((failure) => (
              <p key={failure.failureRef}>
                失败 · {failure.reason}
                {failure.kind === 'field' ? ` · ${failure.pointer}` : ''}
                {failure.recoveryRefs.length
                  ? ` · 恢复依据 ${failure.recoveryRefs.join('、')}`
                  : ''}
                {failure.stop ? ' · 停止' : ''}
              </p>
            ))}
          </li>
        ))}
      </ContextList>
      <ContextList title="来源">
        {[
          <li key="snapshot">
            模型快照 · <code>{view.source.modelId}</code>
          </li>,
          ...Array.from(sources, ([key, source]) => (
            <li key={key}>
              {sourceLabels[source.kind]} ·{' '}
              <code>
                {source.ref}
                {source.pointer}
              </code>
            </li>
          )),
        ]}
      </ContextList>
      {view.audience === 'testing' || view.audience === 'backend' ? (
        <ContextList title="HTTP 义务" empty="当前选择没有 HTTP 义务。">
          {view.data.obligations.map(
            ({ obligationId, assertion, flowId, occurrenceId }) => (
              <li key={obligationId} className="pb-1">
                <p>
                  <code>{obligationId}</code> · {assertion.kind} ·{' '}
                  {assertion.target ? <code>{assertion.target} · </code> : null}
                  <code>{JSON.stringify(assertion.expected)}</code>
                </p>
                <p className="text-muted-foreground">
                  实例 ·{' '}
                  <code>
                    {flowId} / {occurrenceId}
                  </code>
                </p>
              </li>
            ),
          )}
        </ContextList>
      ) : null}
      <ContextList title="验收缺口" empty="当前快照未列出验收缺口。">
        {view.gaps.map((gap) => (
          <li
            key={JSON.stringify([gap.source, gap.kind, gap.message, gap.refs])}
          >
            {sourceLabels[gap.source]} · {gap.message}
          </li>
        ))}
      </ContextList>
    </>
  );
}

function RawContext({ view }: { view: ImplementationContextView }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">原始 JSON</summary>
      {open ? (
        <pre
          tabIndex={0}
          aria-label="实现上下文 JSON"
          className="mt-1 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs focus-visible:ring-2 focus-visible:ring-ring"
        >
          {JSON.stringify(view, null, 2)}
        </pre>
      ) : null}
    </details>
  );
}

export function ImplementationContextPanel({
  reader,
  target,
}: {
  reader: Reader;
  target: ImplementationQuery['target'];
}) {
  const [open, setOpen] = useState(false);
  const [{ audience, continuation }, setSelection] = useState<{
    audience: Audience;
    continuation?: { origin: string; query: ImplementationQuery };
  }>({ audience: 'full' });
  const origin = hashKey([...reader.scope, target]);
  const query =
    continuation?.origin === origin ? continuation.query : { target, audience };
  const { data, error, isPending } = useQuery({
    queryKey: [...reader.scope, query.target, query.audience],
    queryFn: ({ signal }) =>
      reader.read(query).then((view) => {
        signal.throwIfAborted();
        return view;
      }),
    enabled: open,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });
  return (
    <details
      className="min-w-0"
      onToggle={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(event.currentTarget.open);
        }
      }}
    >
      <summary className="cursor-pointer font-medium">实现上下文</summary>
      {open && (
        <div className="mt-2 flex min-w-0 flex-col gap-3 wrap-anywhere">
          <ToggleGroup
            type="single"
            aria-label="实现上下文视角"
            className="flex-wrap"
            value={audience}
            onValueChange={(value) => {
              const next = implementationAudienceSchema.safeParse(value);
              if (!next.success) return;
              const full =
                next.data === 'full' && data && 'full' in data
                  ? data.full
                  : undefined;
              setSelection({
                audience: next.data,
                continuation: full ? { origin, query: full } : undefined,
              });
            }}
          >
            {implementationAudienceSchema.options.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {labels[value]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {isPending && <p role="status">正在读取实现上下文…</p>}
          {error && <p role="status">读取实现上下文失败。{error.message}</p>}
          {data && (
            <>
              {data.status === 'available' ? (
                <AvailableContext view={data} />
              ) : (
                <Alert variant="warning">
                  <AlertTitle>当前步骤尚未编译</AlertTitle>
                  <AlertDescription>
                    <code>
                      {data.selection.flowId} / {data.selection.occurrenceId}
                    </code>
                    {data.step.ownGaps.length ? (
                      <ul className="mt-1 list-disc ps-4">
                        {data.step.ownGaps.map((gap) => (
                          <li
                            key={JSON.stringify([
                              gap.kind,
                              gap.fieldName,
                              gap.message,
                            ])}
                          >
                            {gap.message}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </AlertDescription>
                </Alert>
              )}
              {data.omitted.length > 0 ? (
                <p className="text-muted-foreground">
                  已省略 <code>{data.omitted.join('、')}</code>
                  。选择「完整」续查。
                </p>
              ) : null}
              <RawContext view={data} />
            </>
          )}
        </div>
      )}
    </details>
  );
}
