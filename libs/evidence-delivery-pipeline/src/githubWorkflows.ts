import type { HypermediaFormat } from '@evidence/api';
import {
  DEFAULT_WORKSPACE_CONFIG,
  WORKSPACE_RELATIVE_PATHS,
  type WorkspaceDeliveryConfig,
  workflowMarker,
} from '@evidence/model-io';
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
// Until a repository pins a published version, preserve the existing source
// toolchain. An explicit source ref always wins, even with a version set.
const useSource =
  "vars.EVIDENCE_CLI_VERSION == '' || vars.EVIDENCE_FRAMEWORK_REF != ''";
const useNpm =
  "vars.EVIDENCE_CLI_VERSION != '' && vars.EVIDENCE_FRAMEWORK_REF == ''";
const cliBin = '"$RUNNER_TEMP/evidence-cli/bin"';
const lines = (...script: string[]) => `${script.join('\n')}\n`;
const toolchain: Step[] = [
  {
    ...checkout({
      repository: expression(
        "vars.EVIDENCE_FRAMEWORK_REPOSITORY || 'JayClock/Evidence'",
      ),
      ref: expression("vars.EVIDENCE_FRAMEWORK_REF || 'main'"),
      path: '.evidence-toolchain',
    }),
    name: 'Check out Evidence',
    if: useSource,
  },
  {
    if: useSource,
    uses: 'pnpm/action-setup@v4',
    with: { package_json_file: '.evidence-toolchain/package.json' },
  },
  {
    if: useSource,
    uses: 'actions/setup-node@v4',
    with: {
      'node-version': 22,
      cache: 'pnpm',
      'cache-dependency-path': '.evidence-toolchain/pnpm-lock.yaml',
    },
  },
  {
    name: 'Build Evidence CLI',
    if: useSource,
    'working-directory': '.evidence-toolchain',
    shell: 'bash',
    run: lines(
      'pnpm install --frozen-lockfile',
      'pnpm nx build cli',
      `mkdir -p ${cliBin}`,
      `cat > ${cliBin}/evidence <<'EOF'`,
      '#!/usr/bin/env bash',
      'exec node "$GITHUB_WORKSPACE/.evidence-toolchain/apps/cli/dist/cli.js" "$@"',
      'EOF',
      `chmod +x ${cliBin}/evidence`,
    ),
  },
  {
    if: useNpm,
    uses: 'actions/setup-node@v4',
    with: { 'node-version': '22.22.2' },
  },
  {
    if: useNpm,
    uses: 'actions/cache@v4',
    with: {
      path: '~/.npm',
      key: `evidence-cli-${expression('runner.os')}-${expression('runner.arch')}-${expression('vars.EVIDENCE_CLI_VERSION')}`,
    },
  },
  {
    name: 'Install the pinned Evidence CLI',
    if: useNpm,
    shell: 'bash',
    env: { CLI_VERSION: expression('vars.EVIDENCE_CLI_VERSION') },
    run: lines(
      `[[ "$CLI_VERSION" =~ ^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\\.[0-9A-Za-z-]+)*)?$ ]] || { echo 'Set EVIDENCE_CLI_VERSION to an exact SemVer version.' >&2; exit 1; }`,
      'npm install --global --prefix "$RUNNER_TEMP/evidence-cli" --registry https://registry.npmjs.org --include=optional "@jayclock/evidence-cli@$CLI_VERSION"',
    ),
  },
  {
    name: 'Add Evidence CLI to PATH',
    run: `echo ${cliBin} >> "$GITHUB_PATH"`,
  },
];
const authSecret = { EVIDENCE_FUZZ_AUTH_HEADER: { required: false } };
const permissions = { contents: 'read' } as const;
const runtime = { 'runs-on': 'ubuntu-latest' } as const;
const contractRoot = WORKSPACE_RELATIVE_PATHS.releaseDir;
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
      '[[ -n "$TARGET_URL" ]] || { echo "Set target_url or EVIDENCE_ACCEPTANCE_TARGET_URL." >&2; exit 1; }',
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
      'evidence test "${args[@]}"',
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
    workspaceDelivery?: Pick<
      Partial<WorkspaceDeliveryConfig>,
      'hypermediaFormat' | 'bruno' | 'agentsMd'
    >;
    concurrency?: number;
  } = {},
): Record<string, string> {
  const configuredFormat = workspaceDelivery?.hypermediaFormat;
  const configuredBruno = workspaceDelivery?.bruno;
  const configuredAgentsMd = workspaceDelivery?.agentsMd;
  const exportFlags = [
    ...(hypermediaFormat !== (configuredFormat ?? 'hal')
      ? [`--hypermedia ${hypermediaFormat}`]
      : []),
    ...(bruno !== undefined &&
    bruno !== (configuredBruno ?? DEFAULT_WORKSPACE_CONFIG.delivery.bruno)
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
  }).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${value}`],
  );
  const base = expression('github.event.pull_request.base.sha');
  const pullRequest = "github.event_name == 'pull_request'";
  const contract = `${contractRoot}/openapi.json`;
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
              'evidence check',
              ...(verifySettings.length
                ? [
                    `# ${WORKSPACE_RELATIVE_PATHS.configFile}: ${verifySettings.join(', ')}`,
                  ]
                : []),
              ['evidence export --verify', ...exportFlags].join(' '),
            ),
          },
        ],
      },
      'contract-diff': {
        ...runtime,
        needs: 'model-and-sync',
        if: pullRequest,
        steps: [
          checkout(),
          checkout({ ref: base, path: '.evidence-baseline' }),
          {
            name: 'Compare the published OpenAPI contract',
            if: `hashFiles('.evidence-baseline/${contract}') != ''`,
            uses: 'oasdiff/oasdiff-action/breaking@v0',
            with: {
              base: `.evidence-baseline/${contract}`,
              revision: contract,
              'fail-on': 'WARN',
              review: false,
              'allow-external-refs': true,
            },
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
      description: 'Business context ID (empty for full acceptance)',
      type: 'string',
    },
    gate: {
      description: 'dod or regression (empty for every flow)',
      type: 'string',
    },
    tier: {
      description:
        'smoke, happy, rule_counterexample or derived_negative (empty for all tiers)',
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
      description: 'JSON map of business context IDs to HTTP stub URLs',
      type: 'string',
    },
  };
  const acceptance: Workflow = {
    name: 'Evidence acceptance',
    permissions,
    on: {
      pull_request: null,
      workflow_call: {
        inputs: dispatchInputs,
        secrets: {
          ...authSecret,
          EVIDENCE_ACCEPTANCE_AUTH_PROFILES: { required: false },
        },
      },
      workflow_dispatch: { inputs: dispatchInputs },
    },
    jobs: {
      acceptance: {
        ...runtime,
        if: "github.event_name != 'pull_request' || inputs.target_url != '' || vars.EVIDENCE_ACCEPTANCE_TARGET_URL != ''",
        env: {
          EVIDENCE_ACCEPTANCE_AUTH_PROFILES: expression(
            'secrets.EVIDENCE_ACCEPTANCE_AUTH_PROFILES',
          ),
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
              '--tier happy --tier rule_counterexample --tier derived_negative',
            ),
          ),
          acceptanceStep(
            'Run authored acceptance',
            "env.GATE != 'dod' && env.TIER != 'derived_negative'",
            tiers('--tier smoke --tier happy --tier rule_counterexample'),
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
              AUTH_HEADER: expression(
                'secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header',
              ),
            },
            run: lines(
              `schema=${contractRoot}/openapi.json`,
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
