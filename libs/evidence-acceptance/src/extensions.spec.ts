import { expect, it } from 'vitest';
import { composeAcceptanceExtensions } from './extensions.js';
import { acceptanceExtensionConformance } from './extensionConformance.js';
import {
  implementationAssetsValidator,
  implementationSliceProjector,
} from './implementationArtifacts.js';
import { brunoProjector } from './renderers/bruno/brunoToolBinding.js';
import { clientValidator } from './runner/clientValidator.js';
import { nativeAcceptanceValidator } from './runner/acceptanceValidationReport.js';

const registrations = {
  projectors: [implementationSliceProjector, brunoProjector],
  validators: [
    implementationAssetsValidator,
    nativeAcceptanceValidator,
    clientValidator,
  ],
  conformance: acceptanceExtensionConformance,
};

it('composes the incumbent Bruno projector and formal validator in production', () => {
  expect(composeAcceptanceExtensions().descriptors.map(({ id }) => id)).toEqual(
    [
      'implementation-slices',
      'bruno',
      'implementation-assets',
      'acceptance.playwright',
      'client.playwright',
    ],
  );
});

it.each([
  ['bruno', 'bruno.collection'],
  ['implementation-slices', 'implementation.slices'],
  ['acceptance.playwright', 'verify.acceptance'],
  ['client.playwright', 'verify.client'],
  ['implementation-assets', 'verify.implementation-assets'],
])('fails on dropping the required %s registration', (removed, product) => {
  expect(() =>
    composeAcceptanceExtensions({
      ...registrations,
      projectors: registrations.projectors.filter(
        ({ descriptor }) => descriptor.id !== removed,
      ),
      validators: registrations.validators.filter(
        ({ descriptor }) => descriptor.id !== removed,
      ),
    }),
  ).toThrow(`DEFAULT_PRODUCT_REGISTRATION: ${product} requires ${removed}`);
});

it.each([
  ['input', { input: { kind: 'InteractionAcceptancePlan' } }],
  ['output', { output: { kind: 'BrunoToolBinding' } }],
] as const)('requires the registered Bruno %s kind', (_label, change) => {
  expect(() =>
    composeAcceptanceExtensions({
      ...registrations,
      projectors: [
        implementationSliceProjector,
        {
          ...brunoProjector,
          descriptor: { ...brunoProjector.descriptor, ...change },
        },
      ],
    }),
  ).toThrow('DEFAULT_PRODUCT_DESCRIPTOR: bruno.collection');
});

it('fails if the Bruno registration drops its declared output directory', () => {
  expect(() =>
    composeAcceptanceExtensions({
      ...registrations,
      projectors: [
        implementationSliceProjector,
        {
          ...brunoProjector,
          descriptor: {
            ...brunoProjector.descriptor,
            outputPaths: ['unrelated'],
          },
        },
      ],
    }),
  ).toThrow('DEFAULT_PRODUCT_DESCRIPTOR: bruno.collection');
});

it('requires the obligation map capability for default Bruno handoff', () => {
  expect(() =>
    composeAcceptanceExtensions({
      ...registrations,
      projectors: [
        implementationSliceProjector,
        {
          ...brunoProjector,
          descriptor: {
            ...brunoProjector.descriptor,
            capabilities: ['bruno.collection'],
          },
        },
      ],
    }),
  ).toThrow('DEFAULT_PRODUCT_DESCRIPTOR: bruno.handoff');
});

it('fails if the formal validator drops a required capability', () => {
  expect(() =>
    composeAcceptanceExtensions({
      ...registrations,
      validators: [
        implementationAssetsValidator,
        clientValidator,
        {
          ...nativeAcceptanceValidator,
          descriptor: {
            ...nativeAcceptanceValidator.descriptor,
            capabilities:
              nativeAcceptanceValidator.descriptor.capabilities.filter(
                (item) => item !== 'response.poll',
              ),
          },
        },
      ],
    }),
  ).toThrow('DEFAULT_PRODUCT_DESCRIPTOR: verify.acceptance');
});
