import { readFileSync } from 'node:fs';
import {
  acceptance,
  close,
  listen,
} from '../../../tools/examples/http-fixture.mjs';
import { createSettlementService } from './settlement-service.mjs';
import { createWaybillService, workspace } from './waybill-service.mjs';

const upstream = createWaybillService();
const upstreamUrl = await listen(upstream);
const settlement = createSettlementService(upstreamUrl);
try {
  const target = await listen(settlement);
  const contexts = Object.keys(
    JSON.parse(readFileSync(new URL('stubs.json', import.meta.url))),
  );
  const map = Object.fromEntries(contexts.map((id) => [id, upstreamUrl]));
  const suite = await acceptance(
    workspace,
    target,
    '--scope',
    '9f3d2feb-1bfc-565e-b476-fe3ab2c1ab0f',
    '--stub-map',
    JSON.stringify(map),
    '--tier',
    'happy',
  );
  const flows = [...new Set(suite.steps.map(({ flow }) => flow))];
  if (
    flows.length !== 2 ||
    !flows.includes('on-time-settlement') ||
    !flows.includes('late-settlement')
  )
    throw new Error(`Unexpected settlement flows: ${flows.join(', ')}`);
  if (
    !suite.steps.some((step) => step.url.startsWith(upstreamUrl)) ||
    !suite.steps.some((step) => step.url.startsWith(target))
  )
    throw new Error(
      'Expected HTTP requests to both the target and the mapped stub',
    );
  console.log(
    `Scoped settlement: ${flows.join(', ')} (${suite.steps.length} steps; zero drift)`,
  );
} finally {
  await Promise.all([close(settlement), close(upstream)]);
}
