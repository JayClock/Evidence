import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildDeliveryTopology } from '@evidence-poc/evidence-api';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { workflowMarker } from '@evidence-poc/evidence-model-io';
import { renderGithubWorkflows } from './githubWorkflows.js';

describe('generated GitHub workflows', () => {
  it('renders topology-owned contracts in a deterministic PR-only context matrix', () => {
    const { contexts } = buildDeliveryTopology(createAcceptanceModel());
    const first = renderGithubWorkflows({ contexts });
    expect(
      renderGithubWorkflows({ contexts: [...contexts].reverse() }),
    ).toEqual(first);
    const gate = first['evidence-contract-gate.yml']!;
    expect(gate.split('\n')[0]).toBe(workflowMarker);
    expect(parse(gate)).toMatchObject({
      on: ['pull_request', 'push'],
      jobs: {
        'model-and-sync': {
          steps: expect.arrayContaining([
            expect.objectContaining({
              run: expect.stringContaining('export --verify'),
            }),
          ]),
        },
        'contract-diff': {
          if: "github.event_name == 'pull_request'",
          strategy: {
            'fail-fast': false,
            matrix: {
              context: contexts
                .filter(({ routes }) => routes.length)
                .map(({ id }) => id)
                .sort(),
            },
          },
          steps: expect.arrayContaining([
            expect.objectContaining({
              uses: 'oasdiff/oasdiff-action/breaking@v0',
              if: expect.stringContaining('hashFiles(format('),
              with: {
                base: '.evidence-baseline/.evidence/delivery/release/contexts/${{ matrix.context }}/openapi.json',
                revision:
                  '.evidence/delivery/release/contexts/${{ matrix.context }}/openapi.json',
                review: false,
                'fail-on': 'WARN',
                'allow-external-refs': false,
              },
            }),
          ]),
        },
      },
    });
    expect(
      parse(
        renderGithubWorkflows({ contexts: [] })['evidence-contract-gate.yml']!,
      ).jobs,
    ).not.toHaveProperty('contract-diff');
  });

  it('provides reusable and manual inputs without shell interpolation of workflow expressions', () => {
    const content = renderGithubWorkflows({ contexts: [] })[
      'evidence-acceptance.yml'
    ]!;
    expect(content.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(content);
    expect(workflow.on).toHaveProperty('pull_request');
    for (const trigger of ['workflow_call', 'workflow_dispatch']) {
      expect(workflow.on[trigger].inputs).toMatchObject({
        target_url: { required: true, type: 'string' },
        scope: { type: 'string' },
        gate: { type: 'string' },
        tier: { type: 'string' },
        bail: { type: 'string' },
        baseline_ref: { type: 'string' },
        concurrency: { default: 4, type: 'number' },
      });
    }
    const acceptance = workflow.jobs.acceptance;
    expect(acceptance.if).toContain('vars.EVIDENCE_ACCEPTANCE_TARGET_URL');
    expect(acceptance.env.TARGET_URL).toBe(
      '${{ inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL }}',
    );
    expect(acceptance.env.BASELINE_REF).toContain(
      'github.event.pull_request.base.sha',
    );
    expect(acceptance.steps[1]).toMatchObject({
      with: { ref: '${{ env.BASELINE_REF }}', path: '.evidence-baseline' },
    });
    const [smoke, dod, authored, derived] = acceptance.steps.slice(-4);
    expect(smoke).toMatchObject({
      if: "env.GATE == 'dod'",
      run: expect.stringContaining('--tier smoke --bail'),
    });
    expect(dod.if).toBe("env.GATE == 'dod' && env.TIER != 'smoke'");
    expect(dod.run).toContain('--gate "$GATE"');
    expect(dod.run).toContain('--baseline-workspace .evidence-baseline');
    expect(authored.run).toContain(
      '--tier smoke --tier happy --tier authored_negative',
    );
    expect(derived.run).toContain('--tier derived_negative');
    expect(derived.run).toContain('--no-bail');
    for (const step of [smoke, dod, authored, derived]) {
      expect(step.run).toContain('"${args[@]}"');
      expect(step.run).not.toContain('${{');
    }
    expect(workflow.jobs['contract-fuzz']).toMatchObject({
      needs: 'acceptance',
      uses: './.github/workflows/evidence-contract-fuzz.yml',
    });
  });

  it('renders a managed contract fuzz workflow with runtime inputs and failure artifacts', () => {
    const files = renderGithubWorkflows({ contexts: [] });
    expect(Object.keys(files)).toEqual([
      'evidence-contract-gate.yml',
      'evidence-acceptance.yml',
      'evidence-contract-fuzz.yml',
    ]);
    const content = files['evidence-contract-fuzz.yml']!;
    expect(content.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(content);
    for (const trigger of ['workflow_call', 'workflow_dispatch']) {
      expect(workflow.on[trigger].inputs).toMatchObject({
        target_url: { type: 'string', required: true },
        context: { type: 'string' },
        max_examples: { type: 'number', default: 25 },
        seed: { type: 'string' },
        mode: { type: 'string', default: 'negative' },
        auth_header: { type: 'string' },
      });
    }
    const [prepare, run, upload] =
      workflow.jobs['contract-fuzz'].steps.slice(-3);
    expect(prepare.env.AUTH_HEADER).toBe(
      '${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header }}',
    );
    expect(prepare.run).not.toContain('${{');
    expect(run).toMatchObject({
      uses: 'schemathesis/action@v3',
      with: {
        schema: '${{ steps.contract.outputs.schema }}',
        'base-url': '${{ inputs.target_url }}',
        args: expect.stringContaining(
          '--report-junit-path contract-fuzz-report/junit.xml',
        ),
      },
    });
    expect(run.with.args).not.toContain('${{');
    expect(content).not.toContain('.evidence-toolchain');
    expect(upload).toMatchObject({
      if: 'always()',
      uses: 'actions/upload-artifact@v4',
    });
  });
});
