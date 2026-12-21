import {
  buildVerificationPlan,
  verificationPlanDigest,
  implementationOccurrenceKey,
  type AcceptancePlan,
  type InteractionAcceptancePlan,
} from '@evidence/acceptance-compiler';
import { digestOf } from '@evidence/model-core';
import {
  preflightClientBinding,
  type ClientBinding,
  type ClientBindingTemplate,
} from '../clientBinding.js';
import { acceptanceExtensionRegistry } from '../extensions.js';
import { authHeaders, type AuthProfiles } from './authProfiles.js';
import { clientReport, type BrowserInput } from './clientValidator.js';
import { webUrl } from './webUrl.js';

interface ClientRun {
  acceptance: AcceptancePlan;
  specification: InteractionAcceptancePlan;
  template: ClientBindingTemplate;
  binding?: ClientBinding;
  profiles?: AuthProfiles;
  target?: string;
  flow?: string;
  occurrence?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  invalid?: string;
}

export async function runClientAcceptance(input: ClientRun) {
  const {
    acceptance,
    specification,
    template,
    binding,
    profiles,
    flow,
    occurrence,
    timeoutMs = 5000,
    signal = new AbortController().signal,
  } = input;
  const runId = crypto.randomUUID(),
    startedAt = new Date().toISOString();
  const scenes = specification.data.scenes.filter(
    (row) =>
      (!flow || row.occurrence.flowId === flow) &&
      (!occurrence || row.occurrence.occurrenceId === occurrence),
  );
  const byId = new Map(
    specification.data.clientObligations.map((o) => [o.clientObligationId, o]),
  );
  const selection = scenes.flatMap(({ sceneId, clientObligationRefs }) =>
    clientObligationRefs.map((obligationId) => {
      const { observationRef, occurrence } = byId.get(obligationId)!;
      return { sceneId, obligationId, occurrence, observationRef };
    }),
  );
  const client = {
    specificationDigest: digestOf(specification),
    selection,
    ...(binding && { bindingDigest: digestOf(binding) }),
    ...(binding?.data.build && { build: binding.data.build }),
  };
  const candidate = {
    source: specification.source,
    inputDigest: client.specificationDigest,
  };
  let target: string | undefined;
  if (input.target) {
    try {
      const url = webUrl(input.target);
      if (!url.search && !input.target.includes('?'))
        target = url.href.replace(/\/$/, '');
    } catch {
      /* Never echo a malformed URL or its credentials. */
    }
  }
  const { execution } = acceptance.data;
  const identity = scenes.every(({ roleRefs }) =>
    roleRefs.every((role) => {
      const profile = profiles?.primary[role];
      return execution.auth.scheme === 'header'
        ? profile?.actor
        : profile?.token;
    }),
  );
  const plan = buildVerificationPlan(
    {
      stage: 'client',
      candidate,
      client,
      ...(target && { target }),
      baselineRequired: false,
      scope: {
        selectionDigest: digestOf({
          flow: flow ?? null,
          occurrence: occurrence ?? null,
          selection,
        }),
        ...(flow && { exactFlowId: flow }),
      },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
    },
    {
      client,
      candidate,
      authorizedTargets: new Set(target ? [target] : []),
      executionIdentity: identity ? 'available' : 'missing',
    },
  );
  const stop = (code: string, reason: string, error = false) => ({
    plan,
    validation: clientReport(
      plan,
      runId,
      startedAt,
      [],
      { code, reason, error },
      signal.aborted,
    ),
  });
  if (input.invalid)
    return stop(
      input.invalid,
      'Invalid client input or stale publication. Check the binding, credentials and export.',
      true,
    );
  if (input.target && !target)
    return stop('CLIENT_TARGET', 'Invalid client target', true);
  if (
    (occurrence && !flow) ||
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 2147483647
  )
    return stop('CLIENT_SCOPE', 'Invalid client scope or timeout', true);
  if (!selection.length)
    return stop(
      'CLIENT_EMPTY',
      'No executable client scene matches this selection',
    );
  if (!binding)
    return stop('MISSING_BINDING', 'Provide a ClientBinding with --binding');
  const selected = new Set(
    scenes.map((s) => implementationOccurrenceKey(s.occurrence)),
  );
  const check = preflightClientBinding(binding, template, { selected });
  if (check.status !== 'ready') {
    const code = check.diagnostics.map((row) => row.code).join(', ');
    return stop(
      check.diagnostics[0]!.code,
      'Client binding preflight: ' + code,
      check.status === 'error',
    );
  }
  if (!target)
    return stop(
      'CLIENT_TARGET_MISSING',
      'Provide an explicitly authorized client --target',
    );
  if (!identity || execution.auth.scheme === 'none')
    return stop(
      'CLIENT_IDENTITY_MISSING',
      'Provide a test identity for each selected role',
    );
  const steps = new Map(
    acceptance.data.flows.flatMap(({ id: flowId, steps }) =>
      steps.map(
        (step) =>
          [
            implementationOccurrenceKey({
              flowId,
              occurrenceId: step.occurrenceId,
            }),
            step,
          ] as const,
      ),
    ),
  );
  const cases: BrowserInput['cases'] = [];
  for (const scene of scenes) {
    const step = steps.get(implementationOccurrenceKey(scene.occurrence))!;
    const obligations = scene.clientObligationRefs.map((id) => byId.get(id)!);
    if (
      scene.prerequisites.length ||
      step.navigation.kind !== 'entry' ||
      step.route.path.includes('{') ||
      step.asyncPoll ||
      step.actorSlot === 'foreign' ||
      step.omitAuth ||
      step.route.requiresAuth === false ||
      scene.inputs.some(
        (row) => row.source !== 'user' || typeof row.value === 'object',
      ) ||
      obligations.some(
        (row) =>
          row.evidence !== 'real-client' ||
          row.expected === undefined ||
          !['request', 'value', 'availability'].includes(row.observationKind),
      )
    )
      return stop(
        'CLIENT_CAPABILITY',
        'Selected scene requires an unsupported prerequisite, input or observation',
      );
    const headers = Object.fromEntries(
      scene.roleRefs.map((actingRoleRef) => [
        actingRoleRef,
        authHeaders(
          { ...step, ref: step.occurrenceId, actingRoleRef },
          execution,
          profiles,
        ),
      ]),
    );
    cases.push({ step, scene, obligations, headers });
  }
  if (signal.aborted)
    return stop('CLIENT_CANCELLED', 'Client verification cancelled');
  const digest = verificationPlanDigest(plan);
  const { source } = plan;
  const ownerId = 'client.playwright';
  const options = {
    input: { kind: 'ClientObservation', digest },
    provenance: {
      sourceDigest:
        source.kind === 'acceptance-suite'
          ? source.artifactDigest
          : source.modelDigest,
      modelId: source.modelId,
      planDigest: digest,
      sourceKind: source.kind,
    },
    authorization: { allowed: true, scope: target },
    environment: {
      kind: 'node',
      version: 'runtime',
      capabilities: ['playwright'],
    },
    verification: {
      plan,
      runId,
      obligations: selection.map(({ obligationId: id }) => ({
        id,
        ownerId,
        stateGroup: 'client-runtime',
        requires: ['client.' + byId.get(id)!.observationKind],
      })),
    },
  };
  try {
    const browser: BrowserInput = { target, binding, cases, signal, timeoutMs };
    const validation = await acceptanceExtensionRegistry.validate(
      ownerId,
      { browser, startedAt },
      options,
    );
    return { plan, validation };
  } catch {
    return signal.aborted
      ? stop(
          'CLIENT_CANCELLED',
          'Client verification interrupted. Confirm the application state before another run.',
        )
      : stop(
          'CLIENT_EXECUTION',
          'Driver unavailable or invalid execution evidence. Do not retry an uncertain write.',
          true,
        );
  }
}
