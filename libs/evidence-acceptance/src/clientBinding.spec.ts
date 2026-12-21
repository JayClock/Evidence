import { describe, expect, it } from 'vitest';
import {
  preflightClientBinding,
  readClientBinding,
  readClientBindingTemplate,
  type ClientBinding,
  type ClientBindingTemplate,
} from './clientBinding.js';

const digest = 'sha256:' + 'a'.repeat(64);
const source = {
  kind: 'published' as const,
  modelId: 'commerce',
  modelDigest: digest,
  policyDigest: digest,
  artifactDigest: digest,
};
const build = {
  id: 'web-app',
  version: '2026.12.21',
  digest,
};

function template(): ClientBindingTemplate {
  return readClientBindingTemplate({
    kind: 'ClientBindingTemplate',
    source,
    data: {
      specificationDigest: digest,
      platform: null,
      build: null,
      ready: null,
      identity: null,
      bindings: [
        {
          interactionId: 'order.sign',
          flowId: 'order',
          occurrenceId: 'order.sign.1',
          implementationTaskRef: 'client.order.sign',
          clientObligationIds: ['client.order.total'],
          action: null,
          inputs: [{ pointer: '/quotationId', locator: null }],
          observations: [
            { pointer: '/total', locator: null, interpretation: null },
          ],
        },
      ],
    },
  });
}

function binding(
  overrides: Partial<ClientBinding['data']> = {},
): ClientBinding {
  return readClientBinding({
    kind: 'ClientBinding',
    source,
    data: {
      specificationDigest: digest,
      platform: 'web',
      build,
      ready: { label: 'Ready order page' },
      identity: { testId: 'order-page' },
      bindings: [
        {
          interactionId: 'order.sign',
          flowId: 'order',
          occurrenceId: 'order.sign.1',
          implementationTaskRef: 'client.order.sign',
          clientObligationIds: ['client.order.total'],
          action: { testId: 'sign-order' },
          inputs: [
            { pointer: '/quotationId', locator: { label: 'Quotation' } },
          ],
          observations: [
            {
              pointer: '/total',
              locator: { testId: 'order-total' },
              interpretation: 'decimal-minor',
            },
          ],
        },
      ],
      ...overrides,
    },
  });
}

describe('ClientBinding contracts', () => {
  it('round-trips a complete binding and reports ready', () => {
    const value = binding();
    expect(preflightClientBinding(value, template())).toEqual({
      status: 'ready',
      diagnostics: [],
    });
  });

  it('rejects templates as non-executable', () => {
    const value = template();
    const result = preflightClientBinding(value, value);
    expect(result.status).toBe('error');
    expect(result.diagnostics.map(({ code }) => code)).toContain(
      'TEMPLATE_NOT_EXECUTABLE',
    );
  });

  it('rejects unknown keys and malformed JSON pointers', () => {
    expect(() =>
      readClientBinding({
        ...binding(),
        unexpected: true,
      }),
    ).toThrow(/CLIENT_BINDING_SHAPE/);

    const input = structuredClone(binding());
    input.data.bindings[0]!.inputs[0]!.pointer = '/bad~2pointer';
    expect(() => readClientBinding(input)).toThrow(/CLIENT_BINDING_SHAPE/);
  });

  it('reports duplicate identities, missing entries, dangling references and mismatches', () => {
    const expected = template();
    const duplicate = structuredClone(binding());
    duplicate.data.bindings.push(duplicate.data.bindings[0]!);
    const duplicateResult = preflightClientBinding(duplicate, expected);
    expect(duplicateResult.status).toBe('error');
    expect(duplicateResult.diagnostics.map(({ code }) => code)).toContain(
      'DUPLICATE_IDENTITY',
    );

    const missing = structuredClone(binding());
    missing.data.bindings[0]!.inputs = [];
    expect(preflightClientBinding(missing, expected).status).toBe('incomplete');
    const incomplete = structuredClone(binding());
    incomplete.data.bindings[0]!.action = null;
    incomplete.data.bindings[0]!.inputs[0]!.locator = null;
    incomplete.data.bindings[0]!.observations[0]!.locator = null;
    incomplete.data.bindings[0]!.observations[0]!.interpretation = null;
    const incompleteResult = preflightClientBinding(incomplete, expected);
    expect(incompleteResult.status).toBe('incomplete');
    expect(incompleteResult.diagnostics.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        'MISSING_ACTION_LOCATOR',
        'MISSING_INPUT_LOCATOR',
        'MISSING_OBSERVATION_LOCATOR',
        'MISSING_OBSERVATION_INTERPRETATION',
      ]),
    );

    const dangling = structuredClone(binding());
    dangling.data.bindings[0]!.flowId = 'other-flow';
    const danglingResult = preflightClientBinding(dangling, expected);
    expect(danglingResult.status).toBe('error');
    expect(danglingResult.diagnostics.map(({ code }) => code)).toContain(
      'UNKNOWN_INTERACTION',
    );

    const mismatched = structuredClone(binding());
    mismatched.data.specificationDigest = 'sha256:' + 'b'.repeat(64);
    mismatched.data.build = { ...build, version: 'different' };
    const mismatchResult = preflightClientBinding(mismatched, expected, {
      build,
    });
    expect(mismatchResult.status).toBe('error');
    expect(mismatchResult.diagnostics.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['SPECIFICATION_MISMATCH', 'BUILD_MISMATCH']),
    );
  });
});
