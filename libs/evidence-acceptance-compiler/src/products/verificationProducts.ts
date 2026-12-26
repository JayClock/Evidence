import { equalJsonData } from '@evidence/schema';
import {
  requireDefaultProduct,
  resolveDefaultProducts,
  verificationStages,
  type DefaultProduct,
  type verificationTaskIds,
} from './defaultProducts.js';

type VerificationStage = (typeof verificationStages)[number];
const verificationProducts = resolveDefaultProducts('verify');

// The executable stages known by the current CLI, runner and workflow.
const currentVerification = {
  'model-check': { implementation: 'cli.check', stages: ['contract'] },
  'managed-artifacts': {
    implementation: 'pipeline.verifyWorkspaceDeliverables',
    stages: ['contract'],
  },
  'api-compatibility': {
    implementation: 'cli.diff.oasdiff',
    stages: ['contract'],
  },
  acceptance: {
    implementation: 'acceptance.playwright',
    stages: ['acceptance', 'regression', 'dod'],
  },
  'contract-fuzz': {
    implementation: 'cli.schemathesis',
    stages: ['contract-fuzz'],
  },
  'implementation-assets': {
    implementation: 'implementation-assets',
    stages: ['implementation-assets'],
  },
  report: { implementation: 'verification.report', stages: verificationStages },
} as const satisfies Partial<
  Record<
    (typeof verificationTaskIds)[number],
    {
      implementation: string;
      stages: readonly VerificationStage[];
    }
  >
>;

export function requireVerificationProducts(
  stage: VerificationStage,
  products: readonly Extract<
    DefaultProduct,
    { phase: 'verify' }
  >[] = verificationProducts,
) {
  const selected = products.filter(
    (product): product is Extract<DefaultProduct, { phase: 'verify' }> =>
      product.phase === 'verify' && product.stages.includes(stage),
  );
  const current = selected.filter(
    ({ availability }) => availability === 'current',
  );
  const expected = Object.entries(currentVerification).filter(
    ([, registration]) =>
      (registration.stages as readonly string[]).includes(stage),
  );
  for (const [task, { implementation, stages }] of expected) {
    const product = requireDefaultProduct(
      'verify',
      `verify.${task}`,
      implementation,
      products,
    );
    if (product.task !== task || !equalJsonData(product.stages, stages))
      throw new Error(
        `DEFAULT_PRODUCT_REGISTRATION: verify.${task} has a mismatched task or stage`,
      );
  }
  if (current.length !== expected.length)
    throw new Error(
      `DEFAULT_PRODUCT_REGISTRATION: unexpected current verifier for ${stage}`,
    );
  return selected;
}
