import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildDeliveryTopology } from '@evidence-poc/evidence-api';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { workflowMarker } from '@evidence-poc/evidence-model-io';
import { renderGithubWorkflows } from './githubRenderer.js';

describe('generated GitHub workflows', () => {
  it('renders topology-owned contracts in a deterministic PR-only service matrix', () => {
    const { services } = buildDeliveryTopology(createAcceptanceModel());
    const first = renderGithubWorkflows({ services });
    expect(
      renderGithubWorkflows({ services: [...services].reverse() }),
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
              service: services
                .filter(({ routes }) => routes.length)
                .map(({ id }) => id)
                .sort(),
            },
          },
          steps: expect.arrayContaining([
            expect.objectContaining({
              run: expect.stringContaining(
                'diff .evidence-baseline . --service "$SERVICE_ID"',
              ),
            }),
          ]),
        },
      },
    });
    expect(
      parse(
        renderGithubWorkflows({ services: [] })['evidence-contract-gate.yml']!,
      ).jobs,
    ).not.toHaveProperty('contract-diff');
  });

  it('provides reusable and manual inputs without shell interpolation of workflow expressions', () => {
    const content = renderGithubWorkflows({ services: [] })[
      'evidence-acceptance.yml'
    ]!;
    expect(content.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(content);
    for (const trigger of ['workflow_call', 'workflow_dispatch']) {
      expect(workflow.on[trigger].inputs).toMatchObject({
        target_url: { required: true, type: 'string' },
        scope: { type: 'string' },
        gate: { type: 'string' },
        concurrency: { default: 4, type: 'number' },
      });
    }
    const step = workflow.jobs.acceptance.steps.at(-1);
    expect(step.env.TARGET_URL).toBe('${{ inputs.target_url }}');
    expect(step.run).toContain('"${args[@]}"');
    expect(step.run).not.toContain('${{');
  });
});
