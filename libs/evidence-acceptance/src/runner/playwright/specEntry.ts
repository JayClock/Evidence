import { readFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { AcceptanceTier, SuiteStep } from '../../compiler/types.js';
import { createSuiteDrift } from '../suiteDrift.js';
import { startContractStubs } from '../stubs/stubServer.js';
import { executeFlow } from './flowSteps.js';
import { testTitle, type FlowOutcome, type RunPlan } from './protocol.js';

export function registerAcceptanceTests(file: string, tier: AcceptanceTier) {
  const plan = JSON.parse(readFileSync(file, 'utf8')) as RunPlan;
  const stage = plan.stages.find((candidate) => candidate.tier === tier);
  const outcomeFile = (index: number) =>
    path.join(path.dirname(file), `outcome-${index}.json`);
  const stubMap = new Map(plan.stubMap);
  const stubContracts = new Map(
    plan.stubContracts.map(([id, contract]) => [
      id,
      { ...contract, routes: new Map(contract.routes) },
    ]),
  );
  let inspector: ReturnType<typeof createSuiteDrift> | undefined;

  for (const [index, flow] of plan.projection.flows.entries()) {
    if (flow.tier !== tier) continue;
    test(testTitle(index), async ({ request }, info) => {
      let failedAncestor: string | undefined;
      let failed = false;
      const selected = plan.flows[index]!;
      try {
        if (selected.ancestor !== undefined) {
          const file = outcomeFile(selected.ancestor);
          let upstream: FlowOutcome | undefined;
          await expect
            .poll(
              async () => {
                try {
                  upstream = JSON.parse(
                    await readFile(file, 'utf8'),
                  ) as FlowOutcome;
                } catch (error) {
                  if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
                    throw error;
                }
                return upstream !== undefined;
              },
              { timeout: 600_000, intervals: [10, 25, 50, 100] },
            )
            .toBe(true);
          failedAncestor = upstream?.failedAncestor;
        }
        if (failedAncestor !== undefined) {
          test.skip(true, `upstream failed: ${failedAncestor}`);
          return;
        }
        try {
          const inspectDrift = await (inspector ??= createSuiteDrift(
            plan.projection,
            plan.openApi,
          ));
          const destination = (step: SuiteStep, read = false) => {
            const entry = selected.destinations[step.ref];
            return (
              (read ? (entry?.read ?? entry?.write) : entry?.write) ??
              step.contextRef
            );
          };
          const evidenceIds = new Map<string, string>();
          const stubs = await startContractStubs(
            stubContracts,
            flow,
            destination,
            evidenceIds,
          );
          try {
            const steps = await executeFlow(
              flow,
              { ...plan.http, stubMap, destination, inspectDrift },
              request,
              stubs,
              evidenceIds,
            );
            await info.attach('evidence-steps', {
              body: JSON.stringify(steps),
              contentType: 'application/json',
            });
            failed = steps.some((step) => !step.passed && !step.skipped);
          } finally {
            await stubs.close();
          }
        } catch (error) {
          failed = true;
          await info.attach('evidence-error', {
            body: error instanceof Error ? error.message : String(error),
            contentType: 'text/plain',
          });
        }
        if (failed) {
          failedAncestor = flow.id;
          // Advisory scheduling for non-bailing stages still publishes red evidence;
          // failing a project here would prevent all of its dependants from running.
          if (stage?.bail)
            throw new Error(`Acceptance flow failed: ${flow.id}`);
        }
      } finally {
        const file = outcomeFile(index);
        const transient = `${file}.${process.pid}.tmp`;
        const outcome: FlowOutcome = { failedAncestor };
        await writeFile(transient, JSON.stringify(outcome));
        await rename(transient, file);
      }
    });
  }
}
