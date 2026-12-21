import type {
  DeliveryReviewRoute,
  ReadRouteBinding,
} from '@evidence/desktop-contracts/delivery';
import { Button, Card } from '@evidence/desktop-ui-kit';
import {
  indexStorySteps,
  readStoryRoute,
  uniqueMatch,
  type DomainGraph,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  groupDefinedBy,
  type ReadStoryAST,
  type ReadStoryStep,
} from '@evidence/schema';

const operationLabels: Record<ReadStoryStep['readKind'], string> = {
  canonical_detail: '查阅单条详情',
  contextual_collection: '按上下文查阅列表',
  top_level_collection: '查阅列表',
  async_poll_result: '轮询结果',
};

export function ReadStoryPermissionsView({
  story,
  graph,
  readBindings,
  routes,
  selectedStepRef,
  onEditPermissions,
}: {
  story: ReadStoryAST;
  graph: DomainGraph;
  readBindings?: readonly ReadRouteBinding[];
  routes?: readonly DeliveryReviewRoute[];
  selectedStepRef?: string;
  onEditPermissions?: (target: {
    storyId: string;
    stepRef: string;
    routeId: string;
  }) => void;
}) {
  const bindings = indexStorySteps(readBindings ?? []);
  const routesById = new Map<string, DeliveryReviewRoute>();
  for (const [id, matches] of groupDefinedBy(routes ?? [], ({ id }) => id)) {
    const route = uniqueMatch(matches);
    if (route) routesById.set(id, route);
  }
  const label = (ref: string) => graph.getEntity(ref)?.label ?? ref;

  return (
    <section
      aria-label="查阅权限"
      className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto overscroll-contain text-sm"
    >
      <h2 className="font-semibold">{story.title}</h2>
      {story.steps.map((step) => {
        const stepRef = canonicalStepRef(story.id, step.id);
        const binding = uniqueMatch(bindings.get(stepRef));
        const route =
          binding &&
          binding.storyId === story.id &&
          binding.stepId === step.id &&
          readStoryRoute(binding, routesById);
        const available =
          binding &&
          route &&
          route.entityRef === step.targetEntityRef &&
          route.contextRef === binding.contextRef;
        const fields = available
          ? (route.responseFields ?? route.outputFields)
          : [];
        return (
          <Card key={stepRef} className="shrink-0 gap-2 p-3">
            <h3
              className="font-medium focus-visible:outline-2 focus-visible:outline-ring"
              data-dialog-autofocus={
                selectedStepRef === stepRef ? '' : undefined
              }
              tabIndex={selectedStepRef === stepRef ? -1 : undefined}
              aria-current={selectedStepRef === stepRef ? 'step' : undefined}
            >
              第 {step.sequence} 步 · {operationLabels[step.readKind]} ·{' '}
              {label(step.targetEntityRef)}
            </h3>
            <p className="text-muted-foreground">
              故事查阅角色 · {label(step.actorRef)}
            </p>
            {available ? (
              <>
                <p>
                  <code className="wrap-anywhere">
                    {route.method} {route.path}
                  </code>
                </p>
                <p>
                  接口允许角色 ·{' '}
                  {binding.allowedPartyRoleRefs.map(label).join('、') ||
                    '当前投影未列出角色'}
                </p>
                <h4 className="font-medium">可见字段</h4>
                {fields.length > 0 ? (
                  <ul className="list-disc ps-4">
                    {fields.map(({ name, label }) => (
                      <li key={name} className="wrap-anywhere">
                        {label}{' '}
                        <code className="text-muted-foreground">{name}</code>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    当前投影未列出可见字段。
                  </p>
                )}
                {onEditPermissions && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    className="self-start"
                    onClick={() =>
                      onEditPermissions({
                        storyId: story.id,
                        stepRef,
                        routeId: route.id,
                      })
                    }
                  >
                    在交付中心编辑权限
                  </Button>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">
                {readBindings && routes
                  ? '此查阅步骤缺少有效的读取操作绑定。'
                  : '当前修订的读取操作绑定待确认。'}
              </p>
            )}
          </Card>
        );
      })}
    </section>
  );
}
