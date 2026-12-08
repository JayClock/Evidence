import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from '@evidence/api/delivery';
import { WORKSPACE_RELATIVE_PATHS } from '@evidence/model-io';
import {
  authHeadersOf,
  type WorkspaceAcceptanceConfig,
  type DeliveryProjectionPolicy,
} from '@evidence/schema';
import { brunoEnvironment } from './brunoRenderer.js';

export const contractIndexVersion = '3.0';
const { evidenceDir, indexFile, acceptanceDir, releaseDir, rulesDir } =
  WORKSPACE_RELATIVE_PATHS;
export const indexPaths = {
  workspaceIndexFile: indexFile,
  acceptanceDir,
  releaseDir,
  openapiEntryFile: `${releaseDir}/openapi.json`,
  openapiPathsDir: `${releaseDir}/paths`,
  openapiSchemasDir: `${releaseDir}/components/schemas`,
  topologyFile: `${releaseDir}/topology.json`,
  rulesDir,
  manifestFile: `${acceptanceDir}/index/manifest.json`,
  triageFile: `${acceptanceDir}/index/triage.json`,
} as const;

export function protocolContract(
  format: HypermediaFormat,
  auth: DeliveryProjectionPolicy['auth'],
  acceptance: WorkspaceAcceptanceConfig,
) {
  const forms = format === 'hal-forms';
  return {
    readOnlyPaths: [`${evidenceDir}/`],
    avoidLoadingFullFiles: [
      `${indexPaths.acceptanceDir}/evidence-acceptance.json`,
    ],
    requestContextHeaders: {
      scheme: auth.scheme,
      auth: authHeadersOf(auth),
      asOf: acceptance.clockHeader,
    },
    nativeOnlyChecks: [
      'idempotency.replay',
      'idempotency.conflict',
      'cache.conditional_get',
      'concurrency.singleton_race',
    ],
    credentials:
      'Set the auth_* secret variables locally in Bruno (never commit credentials). Use evidence test with EVIDENCE_ACCEPTANCE_AUTH_PROFILES for the full suite.',
    pipelineOrder: [
      { step: 1, check: 'route_match', status: 404, code: 'route.missing' },
      {
        step: 2,
        check: 'role_auth',
        status: auth.scheme === 'none' ? [403] : [401, 403],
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
        'Treat domain contexts as read-only. Signing does not write back to the channel. Use topology.json to identify business seams without changing public addresses.',
      httpCaching:
        'Follow the GET operation’s OpenAPI headers. Never use public caching for role-scoped or state-dependent navigation; authorize before checking If-None-Match.',
      flowIsolation:
        'Reset or isolate the test ledger before each independent flow (including retries and derived flows), reloading its domain fixtures. Preserve state within a flow.',
    },
  };
}

export const triageCatalog = {
  schemaVersion: contractIndexVersion,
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
      fix: 'Reject runtime.forbiddenFields with HTTP 422, code input.forbiddenField and error INVALID_INPUT.',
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
        'The response does not follow the GET operation’s OpenAPI headers and may be reused in the wrong caller or representation context.',
      fix: 'Send the Cache-Control policy and Vary fields declared on the GET operation. Where supported, return ETag and honor If-None-Match after authorization.',
    },
    {
      id: 'zero-requests-executed',
      symptom: 'Bruno reports 0 requests executed',
      cause:
        'A tier was run without -r, or the command ran outside the Bruno collection root.',
      fix: `Run the exact command from ${indexPaths.manifestFile} or the affected slice card.`,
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
  return `(cd ${indexPaths.acceptanceDir} && npx @usebruno/cli run ${targets.map(shellArg).join(' ')}${recursive ? ' -r' : ''} --env ${brunoEnvironment}${bail ? ' --bail' : ''})`;
}
