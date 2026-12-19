import { useMemo, useState } from 'react';
import {
  bindReadStories,
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
} from '@evidence/api/delivery';
import type { EditorClient } from '@evidence/model-session';
import type { ReadStoryAST } from '@evidence/schema';
import { Checkbox } from '@evidence/desktop-ui-kit';

/** One allowed actor per GET step. Keep all denials on a surviving step for the same operation. */
function withReader(
  story: ReadStoryAST,
  ids: Set<string>,
  actorRef: string,
  allow: boolean,
) {
  const next = structuredClone(story);
  next.origin = 'authored';
  const checks = next.steps.filter((s) => ids.has(s.id));
  const denied = new Set(checks.flatMap((s) => s.deniedActorRefs ?? []));
  for (const step of checks) delete step.deniedActorRefs;
  if (allow) {
    denied.delete(actorRef);
    let sequence = Math.max(...next.steps.map((s) => s.sequence)) + 1;
    while (next.steps.some((s) => s.id === `reader-${sequence}`)) sequence++;
    next.steps.push({
      ...checks[0]!,
      id: `reader-${sequence}`,
      sequence,
      actorRef,
    });
  } else {
    denied.add(actorRef);
    next.steps = next.steps.filter(
      (s) => !ids.has(s.id) || s.actorRef !== actorRef,
    );
  }
  const first = next.steps.find((s) => ids.has(s.id));
  if (!first) throw new Error('至少保留一个查阅角色。');
  if (denied.size) first.deniedActorRefs = [...denied].sort();
  return next;
}

export function ReadStoryRoles({
  session,
  story,
  routeId,
  disabled,
}: {
  session: EditorClient;
  story: ReadStoryAST;
  routeId: string;
  disabled: boolean;
}) {
  const [error, setError] = useState('');
  const model = session.getDocument();
  const routes = useMemo(() => buildDeliveryRoutes(model), [model]);
  const { bindings } = useMemo(
    () => bindReadStories({ ...model, readStories: [story] }, routes),
    [model, story, routes],
  );
  const checks = story.steps.filter(
    (s) => bindings.get(`${story.id}#${s.id}`)?.id === routeId,
  );
  const route = routes.find((r) => r.id === routeId);
  if (!checks.length || !route) return null;
  const ids = new Set(checks.map((s) => s.id));
  const allowed = new Set(checks.map((s) => s.actorRef));
  const denied = new Set(checks.flatMap((s) => s.deniedActorRefs ?? []));
  const roles = model.entities.filter(
    (e) =>
      e.category === 'role' &&
      e.kind === 'party' &&
      (allowed.has(e.id) ||
        denied.has(e.id) ||
        (route.allowedPartyRoleRefs.length
          ? route.allowedPartyRoleRefs.includes(e.id)
          : e.contextRef === route.contextRef)),
  );
  const toggle = async (actor: string, allow: boolean) => {
    if (disabled || model !== session.getDocument()) return;
    try {
      const updated = withReader(story, ids, actor, allow);
      const planned = {
        ...model,
        readStories: model.readStories.map((s) =>
          s.id === story.id ? updated : s,
        ),
      };
      const { diagnostics } = resolveEffectiveRoutes(planned, routes);
      if (
        diagnostics.some(
          (d) => d.code === 'API_READ_ROLE_CONFLICT' && d.targetRef === routeId,
        )
      )
        throw new Error('该角色还受其他故事或生命周期约束，请先核对接口溯源。');
      await session.requestEdit({
        operator: 'upsert_stories',
        input: { stories: [{ kind: 'read', story: updated }] },
      });
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };
  return (
    <fieldset
      className="space-y-2 rounded border border-border p-3"
      disabled={disabled}
    >
      <legend className="px-1 font-medium">
        查阅角色 · {story.origin === 'ai_derived' ? 'AI 生成' : '手写'}
      </legend>
      {roles.map(({ id, label }) => {
        const checked = allowed.has(id);
        const referenced = checks.some(
          (s) =>
            s.actorRef === id &&
            story.steps.some((other) => other.sourceStepRef === s.id),
        );
        const repeated = checks.filter((s) => s.actorRef === id).length > 1;
        return (
          <label key={id} className="flex items-center gap-2">
            <Checkbox
              checked={checked}
              disabled={
                disabled ||
                (checked && (allowed.size === 1 || referenced || repeated))
              }
              onCheckedChange={(v) => toggle(id, v === true)}
            />
            {label}
            {denied.has(id) && (
              <span className="text-muted-foreground">拒绝 · 403</span>
            )}
            {(referenced || repeated) && (
              <span className="text-muted-foreground">请先调整相关步骤</span>
            )}
          </label>
        );
      })}
      <p className="text-muted-foreground">
        至少保留一名读者。移除角色会生成 403 验收用例，修改后按手写故事保存。
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
