import type { StoryScene } from '@evidence/model-core';
import { ruleRejectionContract } from '@evidence/schema';
import { Badge } from '@evidence/desktop-ui-kit';

export interface StepRouteXRay {
  method: string;
  path: string;
  inputs: readonly string[];
  derived: readonly string[];
}

export function StepEngineeringXRay({
  scene,
  route,
  expanded,
}: {
  scene: StoryScene;
  route?: StepRouteXRay;
  expanded: boolean;
}) {
  const xray = scene.engineeringXRay;
  const inputs = route?.inputs ?? xray?.inputs ?? [];
  const derived = route?.derived ?? xray?.derived ?? [];
  return (
    <section
      aria-label="工程契约 X 光"
      className="mx-2.5 mb-2 rounded-md border border-border bg-muted/50 p-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        {route ? (
          <>
            <Badge variant="outline" className="font-mono uppercase">
              {route.method}
            </Badge>
            <code className="wrap-anywhere">{route.path}</code>
          </>
        ) : (
          <span className="text-muted-foreground">待绑定 API 路由</span>
        )}
        <span className="text-muted-foreground">
          Schema 入参 {inputs.length} · 派生 {derived.length} · CEL{' '}
          {xray?.rules.length ?? 0}
        </span>
      </div>
      {expanded && (
        <div className="mt-2 space-y-1.5">
          {!!inputs.length && (
            <p className="wrap-anywhere">
              <span className="text-muted-foreground">入参 </span>
              <code>{inputs.join('、')}</code>
            </p>
          )}
          {!!derived.length && (
            <p className="wrap-anywhere">
              <span className="text-muted-foreground">派生 </span>
              <code>{derived.join('、')}</code>
            </p>
          )}
          {xray?.rules.map(
            ({ id, kind, label, expression, counterexamples }) => (
              <div key={id} className="space-y-1 border-t border-border pt-1.5">
                <p className="font-medium">CEL · {label}</p>
                <code className="block whitespace-pre-wrap wrap-anywhere">
                  {expression}
                </code>
                {counterexamples?.map((example) => (
                  <div key={example.id} className="text-warning">
                    <p>
                      反例 · {example.title} · HTTP{' '}
                      {ruleRejectionContract(kind)?.status}
                    </p>
                    {example.inputs && (
                      <code className="wrap-anywhere">
                        {JSON.stringify(example.inputs)}
                      </code>
                    )}
                  </div>
                ))}
              </div>
            ),
          )}
        </div>
      )}
    </section>
  );
}
