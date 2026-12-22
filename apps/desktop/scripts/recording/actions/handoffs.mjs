import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { readAcceptancePlan } from '../runtime/workspace.mjs';

function handoff(flows, roles, resource, actor, operation) {
  const actions = resource.states
    .flatMap((s) => s.links)
    .filter((l) => l.method === 'POST');
  for (const { id, steps } of flows) {
    const sources = new Map();
    for (const after of steps) {
      if (
        after.actingRoleRef === actor.roleRef &&
        after.route.operationId === operation
      ) {
        sources.set(after.occurrenceId, after);
        continue;
      }
      const before = sources.get(
        after.dependencies.find((ref) => sources.has(ref)),
      );
      if (!before || after.actingRoleRef === actor.roleRef) continue;
      const next = roles.find((role) => role.roleRef === after.actingRoleRef);
      const follows = (op) =>
        op.operationId === after.route.operationId &&
        op.path === after.route.path &&
        op.method === 'POST';
      if (!actions.some(follows) || !next?.operations.some(follows)) continue;
      return {
        flow: id,
        from: before.occurrenceId,
        to: after.occurrenceId,
        nextRole: next.label,
        navigation: [before.navigation.kind, after.navigation.kind],
      };
    }
  }
}

export function roleHandoffs(
  { issues },
  { roles, resources },
  { data },
  exclusions = [],
) {
  const excluded = new Set(exclusions);
  assert.equal(
    excluded.size,
    exclusions.length,
    'Duplicate handoff exclusions',
  );
  const flows = data.flows
    .filter((f) => ['smoke', 'happy'].includes(f.tier))
    .map(({ id, steps }) => ({
      id,
      steps: steps.filter((s) => s.status >= 200 && s.status < 300),
    }));
  const rows = issues
    .filter((i) => i.code === 'API_ROLE_ISOLATED_STEP')
    .map(({ targetRef, message }) => {
      // The diagnostic exposes the entity ID, but the actor is only in the message.
      const resource = resources.find((r) => r.entityRef === targetRef);
      const actor = roles.find((r) => message.includes('「' + r.label + '」'));
      const matches = actor?.operations.filter(
        (o) =>
          o.resource === resource?.entityKey &&
          o.method === 'POST' &&
          message.includes(' ' + o.path + '，'),
      );
      assert.equal(matches?.length, 1, message);
      const operation = matches[0].operationId;
      const row = { actor: actor.label, operation, resource: resource.label };
      if (excluded.has(actor.label + '/' + operation)) {
        assert(
          !flows.some((f) =>
            f.steps.some(
              (s) =>
                s.route.operationId === operation &&
                s.actingRoleRef === actor.roleRef,
            ),
          ),
          'Recheck newly demonstrated role: ' + message,
        );
        return { ...row, excluded: true };
      }
      const link = handoff(flows, roles, resource, actor, operation);
      assert(link, 'No demonstrated handoff: ' + message);
      return { ...row, ...link };
    });
  assert(rows.length, 'No role-isolated operations found');
  assert.equal(
    new Set(rows.map((row) => row.actor + '/' + row.operation)).size,
    rows.length,
    'Duplicate role-isolated operations',
  );
  assert.equal(
    rows.filter((row) => row.excluded).length,
    excluded.size,
    'Unknown handoff exclusion',
  );
  return { target: ['仅清单'], rows };
}

export async function checkHandoffs(d, exclusions) {
  const load = async (file) =>
    JSON.parse(
      await readFile(path.join(d.workspace, '.evidence', file), 'utf8'),
    );
  await d.check('角色交接 · 验收清单依据', async () =>
    roleHandoffs(
      await load('delivery/release/delivery-status.json'),
      await load('delivery/release/interaction-map.json'),
      await readAcceptancePlan(d.workspace),
      exclusions,
    ),
  );
}
