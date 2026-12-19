import { simulateCommand } from './edit.js';
import { renderStories, syncReads } from '@evidence/runtime';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

export async function storyCommand(
  options: CommandOptions,
  context: CommandContext,
  action?: string,
): Promise<number> {
  if (action === 'simulate') return simulateCommand('story', options, context);
  if (
    options.step !== undefined ||
    options.trigger !== undefined ||
    options.json
  )
    throw Error('--step, --trigger and --json require story simulate');
  if (action && action !== 'sync-reads')
    throw new Error(`Unknown story action ${action}`);
  if (action === 'sync-reads') {
    const workspace = getWorkspace(context, options);
    const count = await syncReads(workspace.root);
    context.stdout(`已同步 ${count} 个查阅故事`);
    return 0;
  }
  const format = stringOption(options.format) ?? 'markdown';
  if (!['text', 'markdown', 'json'].includes(format))
    throw new Error('--format must be text, markdown or json');
  const targetFlow = stringOption(options.flow);
  const workspace = getWorkspace(context, options);
  const exportStory = options.export === true;
  const compact = options.compact === true;
  const result = await renderStories(workspace.root, {
    format,
    targetFlow,
    exportStory,
    compact,
    color: context.color,
  });
  if (!result) {
    context.stderr(`未找到 ID 为 '${targetFlow}' 的业务流。`);
    return 1;
  }
  context.stdout(
    result.file ? '业务故事已成功导出至: ' + result.file : result.content,
  );
  return 0;
}
