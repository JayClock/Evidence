import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { readRegularFile } from '@evidence/model-io';
import { parseRequest } from '@evidence/protocol';
import {
  openEditor,
  readWorkspaceSnapshot,
  runJourney,
  simulateStory,
  type EditRequest,
} from '@evidence/runtime';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

export async function editCommand(
  command: 'model' | 'assumption',
  action: string,
  options: CommandOptions,
  context: CommandContext,
) {
  if (command === 'model' ? action !== 'apply' : action !== 'resolve')
    throw Error('Unknown ' + command + ' action: ' + action);
  const file = stringOption(options.input);
  if (!file) throw Error('--input <json-file> is required');
  const source = readRegularFile(path.resolve(context.cwd, file));
  if (!source) throw Error('Input file not found');
  const input: unknown = JSON.parse(source.toString('utf8'));
  const steps: unknown[] =
    command === 'assumption'
      ? [{ method: 'assumption.resolve', input }]
      : Array.isArray(input)
        ? input
        : [input];
  if (!steps.length || steps.length > 1000)
    throw Error('Expected 1 to 1000 operations');
  const workspace = getWorkspace(context, options);
  const editor = await openEditor(workspace.root, {
    expectedDigest: stringOption(options.ifDigest),
  });
  try {
    const checkpoints = new Map<string, string>();
    const receipts = steps.map((step, i) => {
      if (!step || typeof step !== 'object' || Array.isArray(step))
        throw Error('Invalid operation');
      const { method = 'model.apply', ...fields } = step as Record<
        string,
        unknown
      >;
      if (
        typeof method !== 'string' ||
        ![
          'model.apply',
          'model.undo',
          'model.redo',
          'checkpoint.create',
          'checkpoint.restore',
          'assumption.resolve',
        ].includes(method)
      )
        throw Error('Unsupported batch operation');
      const label = fields.name;
      if (method === 'checkpoint.create' || method === 'checkpoint.restore') {
        if (typeof label !== 'string' || !label.trim())
          throw Error('Checkpoint name required');
        delete fields.name;
        if (method === 'checkpoint.create' && checkpoints.has(label))
          throw Error('Duplicate checkpoint');
        if (method === 'checkpoint.restore')
          fields.checkpointId = checkpoints.get(label);
      }
      const { sessionId, revision } = editor.state();
      const request = parseRequest({
        jsonrpc: '2.0',
        id: i,
        method,
        params: {
          ...fields,
          sessionId,
          expectedRevision: revision,
          operationId: randomUUID(),
        },
      }) as EditRequest;
      const receipt = editor.edit(request);
      if (receipt.checkpointId && typeof label === 'string')
        checkpoints.set(label, receipt.checkpointId);
      return receipt;
    });
    const state = await editor.flush();
    context.stdout(JSON.stringify({ ...state, receipts }));
    return 0;
  } finally {
    await editor.close(true);
  }
}
export async function simulateCommand(
  kind: 'story' | 'journey',
  options: CommandOptions,
  context: CommandContext,
) {
  const flow = stringOption(options.flow);
  if (!flow) throw Error('--flow <id> is required');
  const { root, document, sourceDigest } = await readWorkspaceSnapshot(
    getWorkspace(context, options).root,
  );
  if (kind === 'journey') {
    context.stdout(
      JSON.stringify({ sourceDigest, ...runJourney(root, document, flow) }),
    );
    return 0;
  }
  const step = stringOption(options.step);
  if (!step) throw Error('--step <ref> is required');
  context.stdout(
    JSON.stringify({
      sourceDigest,
      ...simulateStory(
        root,
        document,
        flow,
        step,
        stringOption(options.trigger),
      ),
    }),
  );
  return 0;
}
