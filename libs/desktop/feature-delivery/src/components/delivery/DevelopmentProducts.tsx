import type { DevelopmentStatus } from '@evidence/desktop-contracts/delivery';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@evidence/desktop-ui-kit';
import { DeliveryCopyButton } from './DeliveryCopyButton';

type Props = {
  publication: DevelopmentStatus;
  current: boolean;
};

export function DevelopmentProducts({ publication, current }: Props) {
  const unavailable = !current || 'error' in publication || publication.stale;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="xs" variant="outline">
          开发产物
          {unavailable
            ? ' · 待同步'
            : publication.mock.length > 0
              ? ` · ${publication.flows.length} 可回放 · ${publication.unsupported.length} 缺口`
              : ' · TypeScript'}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] w-[min(90vw,42rem)] max-w-none flex-col">
        <header className="flex flex-col gap-1 px-4 pt-3.5 pb-2">
          <DialogTitle>开发产物</DialogTitle>
          <DialogDescription>
            工作区目录 <code>.evidence/delivery/development/</code>
          </DialogDescription>
        </header>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 text-sm [overflow-wrap:anywhere]">
          {unavailable ? (
            <p role="alert" className="text-warning">
              {'error' in publication
                ? publication.error
                : '开发产物与当前模型不同步。'}{' '}
              请保存模型并在工作区重新完整导出。
              <code className="block">evidence export --workspace .</code>
            </p>
          ) : (
            <PublishedProducts publication={publication} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PublishedProducts({
  publication: { types, mock, flows, unsupported },
}: {
  publication: Exclude<DevelopmentStatus, { error: string }>;
}) {
  const http = mock.includes('http');
  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-md bg-muted p-3 text-xs">
        {types.includes('typescript') && (
          <>
            <dt>TypeScript 类型</dt>
            <dd>
              <code>types/api.d.ts</code>
            </dd>
          </>
        )}
        {mock.length > 0 && (
          <>
            <dt>{http ? 'HTTP Mock 场景' : '业务场景'}</dt>
            <dd>
              <code>mock/scenarios.json</code>
            </dd>
          </>
        )}
        {mock.includes('msw') && (
          <>
            <dt>MSW 处理器</dt>
            <dd>
              <code>mock/msw/handlers.ts</code>
            </dd>
          </>
        )}
      </dl>
      {mock.length > 0 && (
        <>
          <div className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
            <p>
              OpenAPI 示例用于说明字段。Mock
              只回放已发布的业务场景，结果不计入服务验收。
            </p>
            {http && flows.length > 0 && (
              <p>
                在工作区运行下方命令启动本地 HTTP Mock。切换到真实服务时，请更换
                API 地址。
              </p>
            )}
            {mock.includes('msw') && (
              <p>
                在前端项目中安装 MSW，用 <code>handlersFor</code>{' '}
                加载场景。连接真实服务前请停用拦截。
              </p>
            )}
          </div>
          <section>
            <h3 className="font-medium">可回放流程 · {flows.length}</h3>
            <ul className="mt-1 max-h-52 divide-y divide-border overflow-y-auto pe-2 text-xs">
              {flows.map((flowId) => {
                const command =
                  http && /^[a-zA-Z0-9_.-]+$/.test(flowId)
                    ? `evidence mock --workspace . --flow ${flowId} --port 4010`
                    : undefined;
                return (
                  <li key={flowId} className="py-2">
                    <div
                      role="group"
                      aria-label={flowId}
                      className="flex items-center justify-between gap-3"
                    >
                      <code>{command ?? flowId}</code>
                      {command && (
                        <DeliveryCopyButton
                          label="复制启动命令"
                          success="已复制启动命令"
                          size="xs"
                          getText={() => command}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          <section>
            <h3 className="font-medium">
              无法回放的步骤 · {unsupported.length}
            </h3>
            <ul className="divide-y divide-border text-xs">
              {unsupported.map(({ flowId, occurrenceId, reason }) => (
                <li key={`${flowId}/${occurrenceId}`} className="py-2">
                  <p className="mb-1 text-warning">{reason}</p>
                  <code className="text-muted-foreground">
                    {!occurrenceId.startsWith(`${flowId}#`) && `${flowId} / `}
                    {occurrenceId}
                  </code>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
