import type {
  DeliveryTopology,
  HypermediaFormat,
} from '@evidence-poc/evidence-api';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type WorkspaceDeliveryConfig,
  workflowMarker,
} from '@evidence-poc/evidence-model-io';

const setup = `
      - name: Check out Evidence Framework
        uses: actions/checkout@v4
        with:
          repository: \${{ vars.EVIDENCE_FRAMEWORK_REPOSITORY || 'JayClock/Evidence' }}
          ref: \${{ vars.EVIDENCE_FRAMEWORK_REF || 'main' }}
          path: .evidence-toolchain
          persist-credentials: false
      - uses: pnpm/action-setup@v4
        with:
          package_json_file: .evidence-toolchain/package.json
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
          cache-dependency-path: .evidence-toolchain/pnpm-lock.yaml
      - name: Build Evidence CLI
        working-directory: .evidence-toolchain
        run: pnpm install --frozen-lockfile && pnpm nx build cli
`;

const checkout = `
      - uses: actions/checkout@v4
        with:
          persist-credentials: false`;

const acceptanceArgs = `          args=(--target "$TARGET_URL" --concurrency "$FLOW_CONCURRENCY")
          if [[ -n "$SCOPE" ]]; then args+=(--scope "$SCOPE"); fi
          if [[ -n "$STUB_MAP" ]]; then args+=(--stub-map "$STUB_MAP"); fi`;

const gateArgs = `          if [[ -n "$GATE" ]]; then
            args+=(--gate "$GATE")
            if [[ -n "$BASELINE_REF" ]]; then args+=(--baseline-workspace .evidence-baseline); fi
          fi
          case "$BAIL" in
            true) args+=(--bail) ;;
            false) args+=(--no-bail) ;;
            '') ;;
            *) printf 'Invalid bail input: %s\\n' "$BAIL" >&2; exit 1 ;;
          esac`;

const authoredTierArgs = `          if [[ -n "$TIER" ]]; then
            args+=(--tier "$TIER")
          else
            args+=(--tier smoke --tier happy --tier authored_negative)
          fi`;

function acceptanceStep(
  name: string,
  condition: string,
  flags: string,
  useGate = true,
) {
  return `      - name: ${name}
        if: ${condition}
        shell: bash
        run: |
${acceptanceArgs}
${useGate ? `${gateArgs}\n` : ''}${flags}
          node .evidence-toolchain/apps/cli/dist/cli.js test "\${args[@]}"
`;
}

const fuzzInputs = `
      target_url:
        description: Test deployment URL
        type: string
        required: true
      context:
        description: Context ID (empty for the aggregate contract)
        type: string
      max_examples:
        description: Fuzzing examples per operation
        type: number
        default: 25
      seed:
        description: Reproduction seed (empty to generate one)
        type: string
      mode:
        description: negative or all
        type: string
        default: negative
      auth_header:
        description: Optional request header (use the workflow secret for credentials)
        type: string`;

export function renderGithubWorkflows(
  topology: Pick<DeliveryTopology, 'contexts'>,
  hypermediaFormat: HypermediaFormat = DEFAULT_WORKSPACE_CONFIG.delivery
    .hypermediaFormat,
  {
    bruno,
    workspaceDelivery,
    concurrency = DEFAULT_WORKSPACE_CONFIG.acceptance.concurrency,
  }: {
    bruno?: boolean;
    workspaceDelivery?: Partial<WorkspaceDeliveryConfig>;
    concurrency?: number;
  } = {},
): Record<string, string> {
  const contexts = topology.contexts
    .filter(({ routes }) => routes.length)
    .map(({ id }) => id)
    .sort();
  const diff = contexts.length
    ? `
  contract-diff:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        context: ${JSON.stringify(contexts)}
    steps:${checkout}
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.base.sha }}
          path: .evidence-baseline
          persist-credentials: false${setup}      - name: Install the pinned OpenAPI comparator
        working-directory: .evidence-toolchain
        run: pnpm api:setup
      - name: Compare the published context contract
        env:
          CONTEXT_ID: \${{ matrix.context }}
        run: |
          if [[ ! -f ".evidence-baseline/.evidence/delivery/release/contexts/$CONTEXT_ID/openapi.json" ]]; then
            printf 'No baseline contract for new context %s\\n' "$CONTEXT_ID"
            exit 0
          fi
          node .evidence-toolchain/apps/cli/dist/cli.js diff .evidence-baseline . --context "$CONTEXT_ID"
`
    : '';
  const currentContexts = JSON.stringify(contexts);
  const compareRemoved = `
  removed-contracts:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.base.sha }}
          persist-credentials: false
      - name: Check for removed context contracts
        env:
          CURRENT_CONTEXTS: '${currentContexts}'
        run: |
          shopt -s nullglob
          result=0
          for contract in .evidence/delivery/release/contexts/*/openapi.json; do
            context="$(basename "$(dirname "$contract")")"
            if ! jq -e --arg context "$context" 'index($context) != null' <<< "$CURRENT_CONTEXTS" >/dev/null; then
              printf 'Removed published context contract: %s\\n' "$context" >&2
              result=1
            fi
          done
          exit "$result"
`;
  const configuredFormat = workspaceDelivery?.hypermediaFormat;
  const configuredBruno = workspaceDelivery?.bruno;
  const exportFlags = [
    ...(hypermediaFormat !== (configuredFormat ?? 'hal')
      ? [`--hypermedia ${hypermediaFormat}`]
      : []),
    ...(configuredBruno !== undefined &&
    bruno !== undefined &&
    bruno !== configuredBruno
      ? [bruno ? '--bruno' : '--no-bruno']
      : []),
  ];
  // Record the shared settings in the generated bytes while letting the CLI
  // read them at run time. The explicit flags are only for legacy or one-off exports.
  const verifySettings = [
    ...(configuredFormat === undefined
      ? []
      : [`hypermediaFormat=${configuredFormat}`]),
    ...(configuredBruno === undefined ? [] : [`bruno=${configuredBruno}`]),
    ...(workspaceDelivery?.deploymentOverlay === undefined
      ? []
      : [`deploymentOverlay=${workspaceDelivery.deploymentOverlay}`]),
  ];
  const settingsComment = verifySettings.length
    ? `          # .evidence/config.json: ${verifySettings.join(', ')}\n`
    : '';
  return {
    'evidence-contract-gate.yml': `${workflowMarker}
name: Evidence contract gate

on: [pull_request, push]

permissions:
  contents: read

jobs:
  model-and-sync:
    runs-on: ubuntu-latest
    steps:${checkout}${setup}      - name: Check the model and generated deliverables
        run: |
          node .evidence-toolchain/apps/cli/dist/cli.js check
${settingsComment}          node .evidence-toolchain/apps/cli/dist/cli.js export --verify${exportFlags.map((flag) => ` ${flag}`).join('')}
${diff}${compareRemoved}`,
    'evidence-acceptance.yml': `${workflowMarker}
name: Evidence acceptance

on:
  pull_request:
  workflow_call:
    inputs:
      target_url:
        type: string
        required: true
      scope:
        type: string
      gate:
        type: string
      tier:
        type: string
      bail:
        type: string
      baseline_ref:
        type: string
      concurrency:
        type: number
        default: ${concurrency}
      stub_map:
        type: string
    secrets:
      EVIDENCE_FUZZ_AUTH_HEADER:
        required: false
  workflow_dispatch:
    inputs:
      target_url:
        description: Deployment URL
        type: string
        required: true
      scope:
        description: Context or deployment unit ID (empty for full acceptance)
        type: string
      gate:
        description: dod or regression (empty for every flow)
        type: string
      tier:
        description: smoke, happy, authored_negative or derived_negative (empty for all tiers)
        type: string
      bail:
        description: true or false (empty to use the suite's stage policies)
        type: string
      baseline_ref:
        description: Git ref for gate comparison (defaults to PR base SHA on pull requests)
        type: string
      concurrency:
        description: Parallel flows
        type: number
        default: ${concurrency}
      stub_map:
        description: JSON map of context or deployment unit IDs to HTTP stub URLs
        type: string

permissions:
  contents: read

jobs:
  acceptance:
    if: github.event_name != 'pull_request' || inputs.target_url != '' || vars.EVIDENCE_ACCEPTANCE_TARGET_URL != ''
    runs-on: ubuntu-latest
    env:
      TARGET_URL: \${{ inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL }}
      SCOPE: \${{ inputs.scope }}
      GATE: \${{ inputs.gate || (github.event_name == 'pull_request' && 'dod') || '' }}
      TIER: \${{ inputs.tier }}
      BAIL: \${{ inputs.bail }}
      BASELINE_REF: \${{ inputs.baseline_ref || github.event.pull_request.base.sha }}
      FLOW_CONCURRENCY: \${{ inputs.concurrency || ${concurrency} }}
      STUB_MAP: \${{ inputs.stub_map }}
    steps:${checkout}
      - uses: actions/checkout@v4
        if: env.GATE != '' && env.BASELINE_REF != ''
        with:
          ref: \${{ env.BASELINE_REF }}
          path: .evidence-baseline
          persist-credentials: false${setup}${acceptanceStep(
            'Run the smoke gate',
            "env.GATE == 'dod'",
            '          args+=(--tier smoke --bail)',
            false,
          )}${acceptanceStep(
            'Run the DoD gate',
            "env.GATE == 'dod' && env.TIER != 'smoke'",
            `          if [[ -n "$TIER" ]]; then
            args+=(--tier "$TIER")
          else
            args+=(--tier happy --tier authored_negative --tier derived_negative)
          fi`,
          )}${acceptanceStep(
            'Run authored acceptance',
            "env.GATE != 'dod' && env.TIER != 'derived_negative'",
            authoredTierArgs,
          )}${acceptanceStep(
            'Run derived acceptance',
            "env.GATE != 'dod' && (env.TIER == '' || env.TIER == 'derived_negative')",
            '          args+=(--tier derived_negative)',
          )}
  contract-fuzz:
    needs: acceptance
    if: github.event_name != 'pull_request' && inputs.tier == '' && inputs.scope == '' && (inputs.gate == '' || inputs.gate == 'regression')
    uses: ./.github/workflows/evidence-contract-fuzz.yml
    with:
      target_url: \${{ inputs.target_url }}
    secrets:
      EVIDENCE_FUZZ_AUTH_HEADER: \${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER }}
`,
    'evidence-contract-fuzz.yml': `${workflowMarker}
name: Evidence contract fuzz

on:
  workflow_call:
    inputs:${fuzzInputs}
    secrets:
      EVIDENCE_FUZZ_AUTH_HEADER:
        required: false
  workflow_dispatch:
    inputs:${fuzzInputs}

permissions:
  contents: read

jobs:
  contract-fuzz:
    runs-on: ubuntu-latest
    steps:${checkout}${setup}      - uses: actions/setup-python@v5
        id: python
        with:
          python-version: '3.12'
      - uses: actions/cache@v4
        with:
          path: .evidence-toolchain/node_modules/.cache/evidence/schemathesis
          key: schemathesis-\${{ runner.os }}-\${{ runner.arch }}-\${{ steps.python.outputs.python-version }}-\${{ hashFiles('.evidence-toolchain/libs/evidence-acceptance/src/fuzz/schemathesis-version.json') }}
      - name: Install the pinned contract fuzzer
        working-directory: .evidence-toolchain
        run: pnpm fuzz:setup
      - name: Check the deployed OpenAPI contract
        env:
          TARGET_URL: \${{ inputs.target_url }}
          CONTEXT_ID: \${{ inputs.context }}
          MAX_EXAMPLES: \${{ inputs.max_examples }}
          SEED: \${{ inputs.seed }}
          MODE: \${{ inputs.mode }}
          AUTH_HEADER: \${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header }}
        run: |
          mkdir -p contract-fuzz-report
          args=(--target "$TARGET_URL" --max-examples "$MAX_EXAMPLES" --mode "$MODE")
          if [[ -n "$CONTEXT_ID" ]]; then args+=(--context "$CONTEXT_ID"); fi
          if [[ -n "$SEED" ]]; then args+=(--seed "$SEED"); fi
          if [[ -n "$AUTH_HEADER" ]]; then args+=(--header "$AUTH_HEADER"); fi
          node .evidence-toolchain/apps/cli/dist/cli.js fuzz "\${args[@]}" --junit contract-fuzz-report/junit.xml --json > contract-fuzz-report/summary.json
      - name: Upload contract fuzz reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: evidence-contract-fuzz
          path: contract-fuzz-report/
          if-no-files-found: ignore
`,
  };
}
