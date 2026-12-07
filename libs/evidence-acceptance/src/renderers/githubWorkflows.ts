import type {
  DeliveryTopology,
  HypermediaFormat,
} from '@evidence-poc/evidence-api';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type WorkspaceDeliveryConfig,
  workflowMarker,
} from '@evidence-poc/evidence-model-io';
import { stringify } from 'yaml';

type Scalar = string | number | boolean;
type Step = {
  name?: string;
  id?: string;
  if?: string;
  env?: Record<string, string>;
  'working-directory'?: string;
} & (
  | { uses: string; with?: Record<string, Scalar> }
  | { run: string; shell?: 'bash' }
);
type Inputs = Record<
  string,
  {
    type: 'string' | 'number';
    required?: boolean;
    description?: string;
    default?: Scalar;
  }
>;
type Trigger = {
  inputs?: Inputs;
  secrets?: Record<string, { required: boolean }>;
} | null;
type Job = {
  if?: string;
  needs?: string;
  env?: Record<string, string>;
  strategy?: { 'fail-fast': boolean; matrix: Record<string, string[]> };
} & (
  | { 'runs-on': 'ubuntu-latest'; steps: Step[] }
  | {
      uses: string;
      with: Record<string, Scalar>;
      secrets?: Record<string, string>;
    }
);
interface Workflow {
  name: string;
  on: string[] | Record<string, Trigger>;
  permissions: { contents: 'read' };
  jobs: Record<string, Job>;
}

const expression = (source: string) => `\${{ ${source} }}`;
const checkout = (withInputs: Record<string, string> = {}): Step => ({
  uses: 'actions/checkout@v4',
  with: { ...withInputs, 'persist-credentials': false },
});
const toolchain: Step[] = [
  {
    ...checkout({
      repository: expression(
        "vars.EVIDENCE_FRAMEWORK_REPOSITORY || 'JayClock/Evidence'",
      ),
      ref: expression("vars.EVIDENCE_FRAMEWORK_REF || 'main'"),
      path: '.evidence-toolchain',
    }),
    name: 'Check out Evidence Framework',
  },
  {
    uses: 'pnpm/action-setup@v4',
    with: { package_json_file: '.evidence-toolchain/package.json' },
  },
  {
    uses: 'actions/setup-node@v4',
    with: {
      'node-version': 22,
      cache: 'pnpm',
      'cache-dependency-path': '.evidence-toolchain/pnpm-lock.yaml',
    },
  },
  {
    name: 'Build Evidence CLI',
    'working-directory': '.evidence-toolchain',
    run: 'pnpm install --frozen-lockfile && pnpm nx build cli',
  },
];
const lines = (...script: string[]) => `${script.join('\n')}\n`;
const authSecret = { EVIDENCE_FUZZ_AUTH_HEADER: { required: false } };
const permissions = { contents: 'read' } as const;
const runtime = { 'runs-on': 'ubuntu-latest' } as const;
const contractRoot = '.evidence/delivery/release';
const checks =
  'not_a_server_error,status_code_conformance,content_type_conformance,response_schema_conformance';

function acceptanceStep(
  name: string,
  condition: string,
  flags: string[],
  useGate = true,
): Step {
  return {
    name,
    if: condition,
    shell: 'bash',
    run: lines(
      'args=(--target "$TARGET_URL" --concurrency "$FLOW_CONCURRENCY")',
      'if [[ -n "$SCOPE" ]]; then args+=(--scope "$SCOPE"); fi',
      'if [[ -n "$STUB_MAP" ]]; then args+=(--stub-map "$STUB_MAP"); fi',
      ...(useGate
        ? [
            'if [[ -n "$GATE" ]]; then',
            '  args+=(--gate "$GATE")',
            '  if [[ -n "$BASELINE_REF" ]]; then args+=(--baseline-workspace .evidence-baseline); fi',
            'fi',
            'case "$BAIL" in',
            '  true) args+=(--bail) ;;',
            '  false) args+=(--no-bail) ;;',
            "  '') ;;",
            `  *) printf 'Invalid bail input: %s\\n' "$BAIL" >&2; exit 1 ;;`,
            'esac',
          ]
        : []),
      ...flags,
      'node .evidence-toolchain/apps/cli/dist/cli.js test "${args[@]}"',
    ),
  };
}

const tiers = (fallback: string) => [
  'if [[ -n "$TIER" ]]; then',
  '  args+=(--tier "$TIER")',
  'else',
  `  args+=(${fallback})`,
  'fi',
];

export function renderGithubWorkflows(
  topology: Pick<DeliveryTopology, 'contexts'>,
  hypermediaFormat: HypermediaFormat = DEFAULT_WORKSPACE_CONFIG.delivery
    .hypermediaFormat,
  {
    bruno,
    agentsMd,
    workspaceDelivery,
    concurrency = DEFAULT_WORKSPACE_CONFIG.acceptance.concurrency,
  }: {
    bruno?: boolean;
    agentsMd?: boolean;
    workspaceDelivery?: Partial<WorkspaceDeliveryConfig>;
    concurrency?: number;
  } = {},
): Record<string, string> {
  const contexts = topology.contexts
    .filter(({ routes }) => routes.length)
    .map(({ id }) => id)
    .sort();
  const configuredFormat = workspaceDelivery?.hypermediaFormat;
  const configuredBruno = workspaceDelivery?.bruno;
  const configuredAgentsMd = workspaceDelivery?.agentsMd;
  const exportFlags = [
    ...(hypermediaFormat !== (configuredFormat ?? 'hal')
      ? [`--hypermedia ${hypermediaFormat}`]
      : []),
    ...(configuredBruno !== undefined &&
    bruno !== undefined &&
    bruno !== configuredBruno
      ? [bruno ? '--bruno' : '--no-bruno']
      : []),
    ...(agentsMd !== undefined &&
    agentsMd !==
      (configuredAgentsMd ?? DEFAULT_WORKSPACE_CONFIG.delivery.agentsMd)
      ? [agentsMd ? '--agents-md' : '--no-agents-md']
      : []),
  ];
  const verifySettings = Object.entries({
    hypermediaFormat: configuredFormat,
    bruno: configuredBruno,
    agentsMd: configuredAgentsMd,
    deploymentOverlay: workspaceDelivery?.deploymentOverlay,
  }).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${value}`],
  );
  const base = expression('github.event.pull_request.base.sha');
  const pullRequest = "github.event_name == 'pull_request'";
  const contract = `${contractRoot}/contexts/${expression('matrix.context')}/openapi.json`;
  const gate: Workflow = {
    name: 'Evidence contract gate',
    on: ['pull_request', 'push'],
    permissions,
    jobs: {
      'model-and-sync': {
        ...runtime,
        steps: [
          checkout(),
          ...toolchain,
          {
            name: 'Check the model and generated deliverables',
            run: lines(
              'node .evidence-toolchain/apps/cli/dist/cli.js check',
              ...(verifySettings.length
                ? [`# .evidence/config.json: ${verifySettings.join(', ')}`]
                : []),
              [
                'node .evidence-toolchain/apps/cli/dist/cli.js export --verify',
                ...exportFlags,
              ].join(' '),
            ),
          },
        ],
      },
      ...(contexts.length && {
        'contract-diff': {
          ...runtime,
          if: pullRequest,
          strategy: { 'fail-fast': false, matrix: { context: contexts } },
          steps: [
            checkout(),
            checkout({ ref: base, path: '.evidence-baseline' }),
            {
              name: 'Compare the published context contract',
              if: `hashFiles(format('.evidence-baseline/${contractRoot}/contexts/{0}/openapi.json', matrix.context)) != ''`,
              uses: 'oasdiff/oasdiff-action/breaking@v0',
              with: {
                base: `.evidence-baseline/${contract}`,
                revision: contract,
                'fail-on': 'WARN',
                review: false,
                'allow-external-refs': false,
              },
            },
          ],
        },
      }),
      'removed-contracts': {
        ...runtime,
        if: pullRequest,
        steps: [
          checkout({ ref: base }),
          {
            name: 'Check for removed context contracts',
            env: { CURRENT_CONTEXTS: JSON.stringify(contexts) },
            run: lines(
              'shopt -s nullglob',
              'result=0',
              `for contract in ${contractRoot}/contexts/*/openapi.json; do`,
              '  context="$(basename "$(dirname "$contract")")"',
              `  if ! jq -e --arg context "$context" 'index($context) != null' <<< "$CURRENT_CONTEXTS" >/dev/null; then`,
              `    printf 'Removed published context contract: %s\\n' "$context" >&2`,
              '    result=1',
              '  fi',
              'done',
              'exit "$result"',
            ),
          },
        ],
      },
    },
  };
  const dispatchInputs: Inputs = {
    target_url: {
      description: 'Deployment URL',
      type: 'string',
      required: true,
    },
    scope: {
      description: 'Context or deployment unit ID (empty for full acceptance)',
      type: 'string',
    },
    gate: {
      description: 'dod or regression (empty for every flow)',
      type: 'string',
    },
    tier: {
      description:
        'smoke, happy, authored_negative or derived_negative (empty for all tiers)',
      type: 'string',
    },
    bail: {
      description: 'true or false (empty to use suite stage policies)',
      type: 'string',
    },
    baseline_ref: {
      description:
        'Git ref for gate comparison (defaults to PR base SHA on pull requests)',
      type: 'string',
    },
    concurrency: {
      description: 'Parallel flows',
      type: 'number',
      default: concurrency,
    },
    stub_map: {
      description:
        'JSON map of context or deployment unit IDs to HTTP stub URLs',
      type: 'string',
    },
  };
  const acceptance: Workflow = {
    name: 'Evidence acceptance',
    permissions,
    on: {
      pull_request: null,
      workflow_call: { inputs: dispatchInputs, secrets: authSecret },
      workflow_dispatch: { inputs: dispatchInputs },
    },
    jobs: {
      acceptance: {
        ...runtime,
        if: "github.event_name != 'pull_request' || inputs.target_url != '' || vars.EVIDENCE_ACCEPTANCE_TARGET_URL != ''",
        env: {
          TARGET_URL: expression(
            'inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL',
          ),
          SCOPE: expression('inputs.scope'),
          GATE: expression(
            "inputs.gate || (github.event_name == 'pull_request' && 'dod') || ''",
          ),
          TIER: expression('inputs.tier'),
          BAIL: expression('inputs.bail'),
          BASELINE_REF: expression(
            'inputs.baseline_ref || github.event.pull_request.base.sha',
          ),
          FLOW_CONCURRENCY: expression(`inputs.concurrency || ${concurrency}`),
          STUB_MAP: expression('inputs.stub_map'),
        },
        steps: [
          checkout(),
          {
            ...checkout({
              ref: expression('env.BASELINE_REF'),
              path: '.evidence-baseline',
            }),
            if: "env.GATE != '' && env.BASELINE_REF != ''",
          },
          ...toolchain,
          acceptanceStep(
            'Run the smoke gate',
            "env.GATE == 'dod'",
            ['args+=(--tier smoke --bail)'],
            false,
          ),
          acceptanceStep(
            'Run the DoD gate',
            "env.GATE == 'dod' && env.TIER != 'smoke'",
            tiers(
              '--tier happy --tier authored_negative --tier derived_negative',
            ),
          ),
          acceptanceStep(
            'Run authored acceptance',
            "env.GATE != 'dod' && env.TIER != 'derived_negative'",
            tiers('--tier smoke --tier happy --tier authored_negative'),
          ),
          acceptanceStep(
            'Run derived acceptance',
            "env.GATE != 'dod' && (env.TIER == '' || env.TIER == 'derived_negative')",
            ['args+=(--tier derived_negative)'],
          ),
        ],
      },
      'contract-fuzz': {
        needs: 'acceptance',
        if: "github.event_name != 'pull_request' && inputs.tier == '' && inputs.scope == '' && (inputs.gate == '' || inputs.gate == 'regression')",
        uses: './.github/workflows/evidence-contract-fuzz.yml',
        with: { target_url: expression('inputs.target_url') },
        secrets: {
          EVIDENCE_FUZZ_AUTH_HEADER: expression(
            'secrets.EVIDENCE_FUZZ_AUTH_HEADER',
          ),
        },
      },
    },
  };
  const fuzzInputs: Inputs = {
    target_url: {
      description: 'Test deployment URL',
      type: 'string',
      required: true,
    },
    context: {
      description: 'Context ID (empty for the aggregate contract)',
      type: 'string',
    },
    max_examples: {
      description: 'Fuzzing examples per operation',
      type: 'number',
      default: 25,
    },
    seed: {
      description: 'Reproduction seed (empty to generate one)',
      type: 'string',
    },
    mode: {
      description: 'negative or all',
      type: 'string',
      default: 'negative',
    },
    auth_header: {
      description:
        'Optional Authorization header (use the workflow secret for credentials)',
      type: 'string',
    },
  };
  const fuzz: Workflow = {
    name: 'Evidence contract fuzz',
    permissions,
    on: {
      workflow_call: { inputs: fuzzInputs, secrets: authSecret },
      workflow_dispatch: { inputs: fuzzInputs },
    },
    jobs: {
      'contract-fuzz': {
        ...runtime,
        steps: [
          checkout(),
          {
            id: 'contract',
            name: 'Select the published contract',
            shell: 'bash',
            env: {
              CONTEXT_ID: expression('inputs.context'),
              AUTH_HEADER: expression(
                'secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header',
              ),
            },
            run: lines(
              `schema=${contractRoot}/openapi.json`,
              'if [[ -n "$CONTEXT_ID" ]]; then',
              '  [[ "$CONTEXT_ID" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]] || { echo "Invalid context ID" >&2; exit 1; }',
              `  schema="${contractRoot}/contexts/$CONTEXT_ID/openapi.json"`,
              'fi',
              'test -f "$schema"',
              'printf "schema=%s\\n" "$schema" >> "$GITHUB_OUTPUT"',
              'if [[ -n "$AUTH_HEADER" ]]; then',
              `  [[ "$AUTH_HEADER" == 'Authorization: '* && "$AUTH_HEADER" != *$'\\n'* && "$AUTH_HEADER" != *$'\\r'* ]] || { echo 'Expected an Authorization header' >&2; exit 1; }`,
              '  authorization=${AUTH_HEADER#Authorization: }',
              '  printf "::add-mask::%s\\n" "$authorization"',
              '  printf "EVIDENCE_FUZZ_AUTHORIZATION=%s\\n" "$authorization" >> "$GITHUB_ENV"',
              'fi',
              'mkdir -p contract-fuzz-report',
            ),
          },
          {
            name: 'Check the deployed OpenAPI contract',
            uses: 'schemathesis/action@v3',
            env: {
              EVIDENCE_FUZZ_MODE: expression("inputs.mode || 'negative'"),
              EVIDENCE_FUZZ_SEED: expression('inputs.seed'),
            },
            with: {
              schema: expression('steps.contract.outputs.schema'),
              'base-url': expression('inputs.target_url'),
              'max-examples': expression('inputs.max_examples || 25'),
              version: '4.35.0',
              checks,
              authorization: expression('env.EVIDENCE_FUZZ_AUTHORIZATION'),
              coverage: false,
              // The Action evals its args input: keep this string constant and expand only quoted env variables.
              args: '--phases coverage,fuzzing --max-redirects 0 --mode "$EVIDENCE_FUZZ_MODE" ${EVIDENCE_FUZZ_SEED:+--seed "$EVIDENCE_FUZZ_SEED"} --report json,junit --report-json-path contract-fuzz-report/summary.json --report-junit-path contract-fuzz-report/junit.xml',
            },
          },
          {
            if: 'always()',
            uses: 'actions/upload-artifact@v4',
            with: {
              name: 'evidence-contract-fuzz',
              path: 'contract-fuzz-report/',
              'if-no-files-found': 'ignore',
            },
          },
        ],
      },
    },
  };
  const serialize = (workflow: Workflow) =>
    `${workflowMarker}\n${stringify(workflow, { lineWidth: 0, aliasDuplicateObjects: false })}`;
  return {
    'evidence-contract-gate.yml': serialize(gate),
    'evidence-acceptance.yml': serialize(acceptance),
    'evidence-contract-fuzz.yml': serialize(fuzz),
  };
}
