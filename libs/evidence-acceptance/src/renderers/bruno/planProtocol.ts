import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api/delivery';
import { brunoContextHeaders, brunoEnvironment } from './brunoRenderer.js';

export const planVersion = '2.0';
export const planPaths = {
  acceptanceDir: '.evidence/acceptance',
  releaseDir: '.evidence/delivery/release',
  rulesDir: '.evidence/model/rules',
  guideFile: '.evidence/acceptance/PLAN.md',
  triageFile: '.evidence/acceptance/plan/triage.json',
} as const;

export const planGuide = `# Evidence Incremental Development Guide

> Generated alongside Bruno acceptance tests. Do not edit \`.evidence/\`.
> Run the generated commands from the **project root** (parent of \`.evidence/\`).
> Requires Node.js and Bruno CLI via npx, not Evidence Desktop or Evidence CLI.

## Execution Loop

1. Read \`.evidence/acceptance/plan/index.json\` once. Keep its shared \`contract\`
   and lightweight \`queue\` in context.
2. Process the queue in order: \`T00\`, optional \`T01\`, \`S01…SN\`, then \`G99\`.
3. Read only the current task's \`file\`. If needed, look up its specific operation
   in \`.evidence/delivery/release/openapi.json\`. Do not load other task files,
   full \`projection.json\`, or \`evidence-acceptance.json\`.
4. Implement the task. For a slice, run \`bruno.prefixCommand\` and each
   \`bruno.inPlaceDerived[].command\` from the project root. If the prefix does
   not exercise the canonical GET, verify it separately against the POST result.
5. On a Bruno failure, read \`.evidence/acceptance/plan/triage.json\` on demand.
   Fix and rerun the failing check before advancing to the next task.

## Running Checks

- Keep generated requests in order: later requests consume earlier responses.
- Reset or isolate persistence between independent flows, including reruns and
  individual derived checks. Preserve state within a flow.
- Bruno paths in tasks are relative to \`bruno.cwd\`; commands already change there.
- For a different test server, add \`--env-var host=http://127.0.0.1:<port>\`
  inside the generated command's parentheses.
`;

export function planContract(format: HypermediaFormat) {
  const forms = format === 'hal-forms';
  return {
    readOnlyPaths: ['.evidence/'],
    avoidLoadingFullFiles: [
      `${planPaths.releaseDir}/projection.json`,
      `${planPaths.acceptanceDir}/evidence-acceptance.json`,
    ],
    requestContextHeaders: brunoContextHeaders,
    pipelineOrder: [
      { step: 1, check: 'route_match', status: 404, code: 'route.missing' },
      {
        step: 2,
        check: 'role_auth',
        status: 403,
        code: 'role.forbidden',
        error: 'role.forbidden',
      },
      {
        step: 3,
        check: 'forbidden_fields',
        status: 422,
        code: 'input.forbiddenField',
        error: 'INVALID_INPUT',
      },
      {
        step: 4,
        check: 'schema_validation',
        status: 422,
        code: 'input.invalid',
        error: 'INVALID_INPUT',
      },
      {
        step: 5,
        check: 'parent_and_state',
        status: [404, 409],
        codes: ['resource.missing', 'state.conflict'],
      },
      {
        step: 6,
        check: 'rules_and_capabilities',
        status: [409, 422, 502, 503],
        codes: [
          'guard.rejected',
          'invariant.violated',
          'derivation.failed',
          'capability.rejected',
          'capability.contractViolation',
          'capability.missingProvider',
        ],
      },
    ],
    hypermedia: {
      format,
      mediaType: HYPERMEDIA_MEDIA_TYPES[format],
      actionContainer: forms ? '_templates' : '_links',
      curie: EVIDENCE_CURIE,
      invariants: [
        'Use the declared media type for successful representations; always emit _links.self and _links.curies.',
        'On 201/202, publish the concrete itemPath in Location; the decoded leaf of Location and _links.self.href must equal the generated body.id.',
        'Emit modeled structural links and select available actions using resource state, caller role and asOf.',
        forms
          ? 'Emit POST actions as _templates[templateKey] with title, method: POST, target, contentType: application/json and properties.'
          : 'Emit POST actions as _links[rel] with href and templated: true when the URI requires bindings.',
        'On 202, Location addresses the request item; its GET exposes ev:result when the result becomes available.',
      ],
    },
    backend: {
      immutability:
        'Append immutable business evidence. Record exceptions as new compensation or handoff facts, never edits to history.',
      instanceOwnership:
        'Bind the authenticated caller to the parties of the specific contract or inquiry. Verify parent-child ownership and keep causal parent instance IDs for navigation.',
      exactArithmetic:
        'Use exact integer or decimal arithmetic for monetary and quantity derivations.',
      monotonicClock:
        'Evaluate business windows and stamp facts in UTC using RequestContext.asOf. An occurrence cannot precede its causal predecessors.',
      atomicity:
        'Commit evidence and the resulting parent requestState together, enforcing any singleton slot atomically. Failed checks and capability calls leave no partial writes.',
      contextBoundaries:
        'Treat domain contexts as read-only. Signing does not write back to the channel. When deployed separately, follow deployment-topology.json without changing public addresses.',
      httpCaching:
        'Follow the GET cacheContract and OpenAPI headers. Never use public caching for role-scoped or state-dependent navigation; authorize before checking If-None-Match.',
      flowIsolation:
        'Reset or isolate the test ledger before each independent flow (including retries and derived flows), reloading its domain fixtures. Preserve state within a flow.',
    },
  };
}

export const foundation = {
  id: 'T00',
  kind: 'foundation',
  title: 'Build the shared backend foundation',
  dependsOn: [],
  checklist: [
    'Persistence & Ledger Isolation: persist facts with causal parent IDs and provide a test-only reset or isolated ledger per flow.',
    'RequestContext: inject caller roles and ISO-8601 asOf from the test headers; in production use authenticated roles and the system clock. Evaluate rules against asOf, not Date.now().',
    'Auth-First Strict Validation: follow contract.pipelineOrder and enforce additionalProperties: false with distinct forbiddenField and invalid errors.',
    'Unified Hypermedia Serializer: follow contract.hypermedia for Location, resource identity, CURIEs and state-, role- and time-dependent navigation.',
    'HTTP Cache Headers: enforce contract.backend.httpCaching and the GET cacheContract from each task.',
  ],
  doneCriteria: [
    'Programmatic tests demonstrate ledger isolation and causal lineage.',
    'Programmatic tests demonstrate injected roles and clock, authorization before validation, and matching ID, Location and self.',
  ],
} as const;

export const planTriage = {
  schemaVersion: planVersion,
  cases: [
    {
      id: 'pre-request-missing-target',
      symptom: 'Missing ev:... target / Unbound URI variable',
      cause:
        'An earlier response omitted a link or template, returned an ID inconsistent with Location/self, or earlier prefix steps were skipped.',
      fix: 'Emit applicable hypermedia from the slice file, check response identity and URI bindings, and run the full prefixCommand.',
    },
    {
      id: 'auth-after-validation',
      symptom: 'Expected 403 role.forbidden got 422',
      cause: 'Body validation ran before role authorization.',
      fix: 'Follow contract.pipelineOrder: authorize the caller role before schema validation.',
    },
    {
      id: 'forbidden-field-accepted',
      symptom: 'Expected 422 input.forbiddenField got 201',
      cause:
        'Server-owned fields were ignored or additionalProperties: false was not enforced.',
      fix: 'Reject postRoute.forbiddenFields with HTTP 422, code input.forbiddenField and error INVALID_INPUT.',
    },
    {
      id: 'cross-flow-state-conflict',
      symptom: 'Unexpected 409 state.conflict across separate flows',
      cause:
        'Persistence leaked across flows sharing seeds or singleton slots.',
      fix: 'Reset or isolate the test ledger and reload fixtures before each independent flow.',
    },
    {
      id: 'unsafe-get-cache',
      symptom:
        'Cache-Control header violation on GET, missing Vary field or missing ETag',
      cause:
        'The response does not follow the GET cacheContract and may be reused in the wrong caller or representation context.',
      fix: 'Send Cache-Control: private, no-cache with the declared Vary fields. Where supported, return ETag and honor If-None-Match after authorization.',
    },
    {
      id: 'zero-requests-executed',
      symptom: 'Bruno reports 0 requests executed',
      cause:
        'A tier was run without -r, or the command ran outside the Bruno collection root.',
      fix: 'Run the exact (cd .evidence/acceptance && npx @usebruno/cli run ...) command from the task.',
    },
  ],
} as const;

function shellArg(value: string) {
  return /^[\w./%-]+$/.test(value)
    ? value
    : `'${value.replace(/'/g, `'"'"'`)}'`;
}

export function brunoCommand(
  targets: readonly string[],
  { recursive = false, bail = false } = {},
) {
  return `(cd ${planPaths.acceptanceDir} && npx @usebruno/cli run ${targets.map(shellArg).join(' ')}${recursive ? ' -r' : ''} --env ${brunoEnvironment.environment}${bail ? ' --bail' : ''})`;
}
