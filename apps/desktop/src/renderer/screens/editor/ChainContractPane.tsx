import type { DeliveryReviewRoute } from '@evidence/desktop-contracts/delivery';
import { Badge, Button, httpMethodStyle } from '@evidence/desktop-ui-kit';
import type { EntityLabel } from './ChainRailContent';

type Field = DeliveryReviewRoute['fields'][number];
const origin: Record<Field['reason'], string> = {
  caller: '调用方',
  derived: '服务端派生',
  'service-time': '服务端打点',
  'service-id': '服务端生成',
  'service-value': '服务端赋值',
};

function ContractFields({
  title,
  fields,
  request = false,
}: {
  title: string;
  fields: readonly Field[];
  request?: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="font-semibold">{title}</h3>
      {fields.length === 0 ? (
        <p className="text-muted-foreground">无</p>
      ) : (
        <table
          aria-label={title}
          className="w-full table-fixed text-left wrap-anywhere"
        >
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th scope="col" className="w-1/2 p-1 font-medium">
                字段
              </th>
              <th scope="col" className="w-1/5 p-1 font-medium">
                类型
              </th>
              <th scope="col" className="p-1 font-medium">
                {request ? '入参要求' : '归属'}
              </th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <tr key={field.name} className="border-b border-border align-top">
                <th
                  scope="row"
                  title={field.meaning || field.label}
                  className="p-1 text-left font-medium"
                >
                  <code>{field.name}</code>
                  {field.label !== field.name && (
                    <span className="block text-muted-foreground">
                      {field.label}
                    </span>
                  )}
                </th>
                <td className="p-1 font-mono">{field.valueType}</td>
                <td className="p-1">
                  {request ? (
                    <Badge variant={field.required ? 'info' : 'outline'}>
                      {field.required ? '必填' : '可选'}
                    </Badge>
                  ) : (
                    <>
                      {origin[field.reason]}
                      {field.ruleRef && (
                        <code className="block text-[11px] text-muted-foreground">
                          {field.ruleRef}
                        </code>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function ChainContractPane({
  route,
  entityLabel,
  selectedForExport,
  onOpenDelivery,
}: {
  route?: DeliveryReviewRoute;
  entityLabel: EntityLabel;
  selectedForExport?: boolean;
  onOpenDelivery?: () => void;
}) {
  if (!route)
    return (
      <div className="flex flex-col items-start gap-2 text-muted-foreground">
        <p>当前对象没有可用的接口契约。</p>
        {onOpenDelivery && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onOpenDelivery}
          >
            打开交付中心查看全部接口
          </Button>
        )}
      </div>
    );
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <Badge style={httpMethodStyle(route.method)}>{route.method}</Badge>
        <code className="min-w-0 wrap-anywhere">{route.path}</code>
        <Badge variant="outline">只读</Badge>
        {selectedForExport !== undefined && (
          <Badge variant={selectedForExport ? 'outline' : 'warning'}>
            {selectedForExport ? '已导出契约' : '候选接口 · 未勾选导出'}
          </Badge>
        )}
      </div>
      <section className="flex flex-col gap-1.5">
        <h3 className="font-semibold">权限与暴露面</h3>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 wrap-anywhere">
          <dt className="text-muted-foreground">暴露级别</dt>
          <dd>{route.exposure === 'external' ? '外部接口' : '内部接口'}</dd>
          <dt className="text-muted-foreground">调用角色</dt>
          <dd>
            {route.allowedPartyRoleRefs.map(entityLabel).join('、') || '未声明'}
          </dd>
          <dt className="text-muted-foreground">回调委托角色</dt>
          <dd>
            {route.allowedCallbackRoleRefs?.map(entityLabel).join('、') || '无'}
          </dd>
        </dl>
      </section>
      {route.method === 'GET' ? (
        <ContractFields title="输出字段" fields={route.outputFields} />
      ) : (
        <>
          <ContractFields title="请求体字段" fields={route.fields} request />
          <ContractFields
            title="服务端字段（只读）"
            fields={[
              ...route.derived,
              ...route.serviceIds,
              ...route.stamped,
              ...route.serviceValues,
            ]}
          />
        </>
      )}
      {onOpenDelivery && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="self-start"
          onClick={onOpenDelivery}
        >
          {selectedForExport === false
            ? '在交付中心审阅并勾选'
            : '打开交付中心'}
        </Button>
      )}
    </div>
  );
}
