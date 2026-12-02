import type {
  DeliveryTopology,
  HypermediaFormat,
} from '@evidence-poc/evidence-api';
import { workflowMarker } from '@evidence-poc/evidence-model-io';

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

export function renderGithubWorkflows(
  topology: Pick<DeliveryTopology, 'services'>,
  hypermediaFormat: HypermediaFormat = 'hal',
): Record<string, string> {
  const services = topology.services
    .filter(({ routes }) => routes.length)
    .map(({ id }) => id)
    .sort();
  const diff = services.length
    ? `
  contract-diff:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        service: ${JSON.stringify(services)}
    steps:${checkout}
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.base.sha }}
          path: .evidence-baseline
          persist-credentials: false${setup}      - name: Install the pinned OpenAPI comparator
        working-directory: .evidence-toolchain
        run: pnpm api:setup
      - name: Compare the published service contract
        env:
          SERVICE_ID: \${{ matrix.service }}
        run: |
          if [[ ! -f ".evidence-baseline/.evidence/delivery/release/services/$SERVICE_ID/openapi.json" ]]; then
            printf 'No baseline contract for new service %s\\n' "$SERVICE_ID"
            exit 0
          fi
          node .evidence-toolchain/apps/cli/dist/cli.js diff .evidence-baseline . --service "$SERVICE_ID"
`
    : '';
  const currentServices = JSON.stringify(services);
  const compareRemoved = `
  removed-contracts:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.base.sha }}
          persist-credentials: false
      - name: Check for removed service contracts
        env:
          CURRENT_SERVICES: '${currentServices}'
        run: |
          shopt -s nullglob
          result=0
          for contract in .evidence/delivery/release/services/*/openapi.json; do
            service="$(basename "$(dirname "$contract")")"
            if ! jq -e --arg service "$service" 'index($service) != null' <<< "$CURRENT_SERVICES" >/dev/null; then
              printf 'Removed published service contract: %s\\n' "$service" >&2
              result=1
            fi
          done
          exit "$result"
`;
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
          node .evidence-toolchain/apps/cli/dist/cli.js export --verify${hypermediaFormat === 'hal-forms' ? ' --hypermedia hal-forms' : ''}
${diff}${compareRemoved}`,
    'evidence-acceptance.yml': `${workflowMarker}
name: Evidence acceptance

on:
  workflow_call:
    inputs:
      target_url:
        type: string
        required: true
      scope:
        type: string
      gate:
        type: string
      concurrency:
        type: number
        default: 4
      stub_map:
        type: string
  workflow_dispatch:
    inputs:
      target_url:
        description: Deployment URL
        type: string
        required: true
      scope:
        description: Context ID (empty for full acceptance)
        type: string
      gate:
        description: dod or regression (empty for every flow)
        type: string
      concurrency:
        description: Parallel flows
        type: number
        default: 4
      stub_map:
        description: JSON map of service IDs to HTTP stub URLs
        type: string

permissions:
  contents: read

jobs:
  acceptance:
    runs-on: ubuntu-latest
    steps:${checkout}${setup}      - name: Run HTTP acceptance
        env:
          TARGET_URL: \${{ inputs.target_url }}
          SCOPE: \${{ inputs.scope }}
          GATE: \${{ inputs.gate }}
          FLOW_CONCURRENCY: \${{ inputs.concurrency }}
          STUB_MAP: \${{ inputs.stub_map }}
        run: |
          args=(--target "$TARGET_URL" --concurrency "$FLOW_CONCURRENCY")
          if [[ -n "$SCOPE" ]]; then args+=(--scope "$SCOPE"); fi
          if [[ -n "$GATE" ]]; then args+=(--gate "$GATE"); fi
          if [[ -n "$STUB_MAP" ]]; then args+=(--stub-map "$STUB_MAP"); fi
          node .evidence-toolchain/apps/cli/dist/cli.js test "\${args[@]}"
`,
  };
}
