import assert from 'node:assert/strict';
import {
  acceptance,
  close,
  listen,
} from '../../../tools/examples/http-fixture.mjs';
import {
  createSettlementService,
  settlementContext,
} from './settlement-service.mjs';
import {
  createWaybillService,
  workspace,
  upstreamContexts,
} from './waybill-service.mjs';

// A journey can repeat the exact same settlement as its source story.
for (const flow of [
  'on-time-settlement',
  'late-settlement',
  'journey-late-delivery-settlement',
]) {
  const upstream = createWaybillService();
  const upstreamUrl = await listen(upstream);
  const settlement = createSettlementService(upstreamUrl);
  try {
    const target = await listen(settlement);
    const map = Object.fromEntries(
      upstreamContexts.map((id) => [id, upstreamUrl]),
    );
    const headers = {
      'x-evidence-role': '871c5a2c-b0c9-5f61-9078-4da07a1ee1f8',
      'x-evidence-actor': 'platform',
    };
    const discovery = await (await fetch(target, { headers })).json();
    assert.equal(
      discovery._links['ev:freight-settlements'].href,
      '/freight-settlements',
    );
    assert.equal(discovery._links['ev:load-offers'], undefined);
    assert.equal(
      (await fetch(`${upstreamUrl}/freight-settlements`, { headers })).status,
      404,
    );
    const options = await fetch(`${target}/freight-settlements`, {
      method: 'OPTIONS',
    });
    assert.equal(options.status, 204);
    assert.match(options.headers.get('allow'), /GET.*POST/);
    const suite = await acceptance(
      workspace,
      target,
      '--scope',
      settlementContext,
      '--filter',
      flow,
      '--stub-map',
      JSON.stringify(map),
      '--tier',
      'happy',
    );
    const flows = [...new Set(suite.steps.map(({ flow }) => flow))];
    assert.deepEqual(flows, [flow]);
    const page = await (
      await fetch(`${target}/freight-settlements?limit=1`, { headers })
    ).json();
    assert.equal(page.total, 1);
    assert.equal(
      page._embedded['ev:freight-settlements'][0].payable_minor,
      flow === 'on-time-settlement' ? 85000 : 80000,
    );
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
}
