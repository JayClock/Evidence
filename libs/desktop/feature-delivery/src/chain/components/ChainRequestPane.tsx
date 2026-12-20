import {
  Badge,
  SelectField,
  SelectItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@evidence/desktop-ui-kit';
import type { ReactNode } from 'react';
import type { ChainSession } from '../state/useChainSession';
import {
  ChainCopy,
  ChainJson,
  ChainVariables,
  type ChainStep,
  type EntityLabel,
} from './ChainRailContent';

export type RequestTab = 'body' | 'variables' | 'identity';

export function ChainRequestPane({
  step,
  entityLabel,
  tab,
  onTabChange,
  chain,
  conceptFields,
}: {
  chain: Pick<
    ChainSession,
    'roleOf' | 'snapshot' | 'busy' | 'focusStep' | 'setRole'
  >;
  step: ChainStep;
  entityLabel: EntityLabel;
  tab: RequestTab;
  onTabChange: (tab: RequestTab) => void;
  conceptFields?: ReactNode;
}) {
  const role = chain.roleOf(step);
  const roleLabel = step.allowedRoles.find(({ ref }) => ref === role)?.label;
  const variables = Object.entries(step.variables);
  const pathOnly = step.method === 'GET' || step.method === 'DELETE';
  const address = step.url ? new URL(step.url) : undefined;
  const path = address ? address.pathname + address.search : step.path;
  const body =
    step.method !== 'GET' && step.method !== 'DELETE' ? step.inputs : undefined;
  return (
    <Tabs
      value={tab}
      onValueChange={(value) => onTabChange(value as RequestTab)}
      className="flex h-full min-w-0 flex-col bg-surface"
    >
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-1 border-b border-border bg-background px-2.5">
        <TabsList
          variant="underline"
          aria-label="请求"
          className="min-w-0 gap-2 overflow-x-auto border-b-0 [&>[role=tab]]:h-[35px] [&>[role=tab]]:shrink-0 [&>[role=tab]]:px-1 [&>[role=tab]]:text-xs [&>[data-state=active]]:font-semibold"
        >
          <TabsTrigger value="body">
            {pathOnly ? '路径与参数' : '请求体'}
          </TabsTrigger>
          <TabsTrigger value="variables">变量 ({variables.length})</TabsTrigger>
          <TabsTrigger value="identity">身份</TabsTrigger>
        </TabsList>
        {tab === 'body' && (
          <ChainCopy
            label={pathOnly ? '复制请求路径' : '复制请求体'}
            value={pathOnly ? path : body}
            raw={pathOnly}
          />
        )}
      </div>
      <TabsContent
        value="body"
        data-concept-scroll="chain-request-body"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto p-2.5"
      >
        {pathOnly ? (
          <div className="grid gap-1.5">
            <code className="wrap-anywhere">{path}</code>
            {!step.url && (
              <p className="text-muted-foreground">等待上游链接或参数。</p>
            )}
          </div>
        ) : body === undefined ? (
          <p className="text-muted-foreground">此请求没有请求体。</p>
        ) : (
          <>
            {conceptFields && (
              <div className="mb-1 flex flex-wrap gap-1">{conceptFields}</div>
            )}
            <ChainJson value={body} label="请求体 JSON" />
          </>
        )}
      </TabsContent>
      <TabsContent
        value="variables"
        data-concept-scroll="chain-request-variables"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto p-2.5"
      >
        {variables.length === 0 ? (
          <p className="text-muted-foreground">此请求不依赖变量。</p>
        ) : (
          <ChainVariables
            label="请求变量"
            source
            rows={variables.map(([name, variable]) => {
              const parent = chain.snapshot?.steps.find(
                ({ ref }) => ref === variable.ref,
              );
              return {
                name,
                value: variable.value,
                source: (
                  <div className="flex min-w-0 flex-col items-start gap-1">
                    <Badge variant={parent ? 'info' : 'outline'}>
                      {variable.value === undefined
                        ? '等待'
                        : parent
                          ? '上游接口捕获'
                          : variable.ref
                            ? '领域种子'
                            : '示例参数'}
                    </Badge>
                    {parent && (
                      <button
                        type="button"
                        className="text-left wrap-anywhere text-primary underline underline-offset-2"
                        onClick={() =>
                          chain.focusStep(parent.ref, parent.entityId)
                        }
                      >
                        {parent.method} {entityLabel(parent.entityId)}
                      </button>
                    )}
                    <code className="text-muted-foreground">
                      {variable.path ?? variable.capture}
                    </code>
                  </div>
                ),
              };
            })}
          />
        )}
      </TabsContent>
      <TabsContent
        value="identity"
        data-concept-scroll="chain-request-identity"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto p-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">调用身份</span>
          {step.allowedRoles.length > 1 ? (
            <SelectField
              size="xs"
              className="max-w-full"
              aria-label="调用身份"
              value={role}
              disabled={chain.busy}
              onValueChange={(ref) => chain.setRole(step.ref, ref)}
            >
              {step.allowedRoles.map(({ ref, label }) => (
                <SelectItem key={ref} value={ref}>
                  {label}
                </SelectItem>
              ))}
            </SelectField>
          ) : (
            <span className="font-medium wrap-anywhere">
              {roleLabel ?? '无需角色'}
            </span>
          )}
          {step.callback && role === step.roleRef && (
            <Badge variant="info">回调角色</Badge>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}
