import { randomUUID } from 'node:crypto';
import type { SuiteFlow } from '../compiler/types.js';
import { executeFlow, type HttpRunOptions } from './flowExecutor.js';
import { isolateIds } from './flowIsolation.js';
import type { StepExecutionResult } from './index.js';

export async function runHttpFlows(
  flows: readonly SuiteFlow[],
  options: HttpRunOptions,
): Promise<StepExecutionResult[]> {
  const batch = `r${randomUUID()}`;
  const reports: StepExecutionResult[][] = [];
  let next = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(flows.length, options.concurrency) },
      async () => {
        while (next < flows.length) {
          const index = next++;
          reports[index] = await executeFlow(
            isolateIds(flows[index]!, `${batch}-${index + 1}`),
            options,
          );
        }
      },
    ),
  );
  return reports.flat();
}
