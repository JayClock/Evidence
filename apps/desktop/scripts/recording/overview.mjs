import assert from 'node:assert/strict';
import { copyFile, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { createRun, output, summary } from './runtime/manifest.mjs';
import { fileDigest, treeDigest } from './runtime/workspace.mjs';
import { verifySnapshot } from './runtime/snapshots.mjs';
import { checkEncoder } from './runtime/media.mjs';
const exec = promisify(execFile);
const bill = 'subscription-proof',
  late = 'story-whatif',
  channel = 'payment-channel';
const edits = [
  [
    bill,
    'third-party-bill',
    0,
    7,
    '已有专栏订阅示例 · 扣了 39 元就能开通吗？',
    'Subscription example · Does a ¥39 debit grant access?',
  ],
  [
    'E12',
    'question',
    0,
    7,
    '先请 AI 只读核对两份协议。',
    'Ask AI to check both agreements without editing.',
  ],
  [
    'E12',
    'explanation',
    0,
    12,
    [
      '已剪短等待。内容提供方发出账单。',
      '支付机构另按委托划款，凭证要能对应这张账单。',
    ],
    [
      'Waiting time shortened. The publisher issues the bill.',
      'The transfer must be traceable to that bill.',
    ],
  ],
  [
    bill,
    'third-party-proof',
    0,
    8,
    '支付机构出具划款凭证，订阅方登记到账确认。',
    'The payment service documents the transfer. The reader records receipt.',
  ],
  [
    bill,
    'third-party-access',
    0,
    6,
    '内容提供方核验本笔到账，再开通阅读权限。',
    'The publisher verifies this payment before granting access.',
  ],
  [
    late,
    'deadline-options',
    3,
    6,
    '本地推演 · 超过 24 小时才确认呢？',
    'Local replay · What if confirmation comes after 24 hours?',
  ],
  [
    late,
    'late-confirmation',
    1,
    7,
    '到账确认受阻，开通申请和回执也随之中断。',
    'The late confirmation blocks the access request and grant.',
  ],
  [
    late,
    'restore-flow',
    4,
    4,
    '恢复原来的正常流程。',
    'Restore the original flow.',
  ],
  [
    channel,
    'channel-request',
    0,
    12,
    ['读者还想委托云桥支付。', '能保留原来的核验和开通条件吗？'],
    [
      'A reader wants to pay through Yunqiao.',
      'Can we keep the original checks?',
    ],
  ],
  [
    channel,
    'channel-result',
    0,
    8,
    'AI 实际修改，已剪短等待。',
    'Live AI edit. Waiting time shortened.',
  ],
  [
    channel,
    'existing-channels',
    0,
    12,
    ['新模型里，原第三方代付仍能走完。', '预付账户也能开通。'],
    [
      'The original payment route still completes.',
      'Prepaid access still works too.',
    ],
  ],
  [
    channel,
    'channel-proof',
    3,
    7,
    '新旅程中，云桥出具同一笔 39 元的划款回执。',
    'Yunqiao supplies a receipt for the same ¥39 bill.',
  ],
  [
    channel,
    'channel-contract',
    4,
    6,
    '工程视角显示生成的契约。此处未连接后端。',
    'Generated API contract. No live backend request here.',
  ],
  [
    channel,
    'channel-confirmation',
    4,
    8,
    '仍核对原账单、金额和期限。回执编号规则待核实。',
    'Same bill, amount and deadline. Receipt ID check pending.',
  ],
];
export const overview = {
  id: 'overview',
  cues: edits.map(([, id, , seconds, zh, en]) => ({ id, seconds, zh, en })),
};
export function validateSources(inputs, preview) {
  const byId = new Map(inputs.map((m) => [m.scene, m]));
  assert.equal(inputs.length, 4);
  assert.equal(byId.size, 4);
  for (const id of [bill, late, channel, 'E12']) {
    const m = byId.get(id);
    assert(
      m &&
        m.mode === 'record' &&
        m.appDigest &&
        m.appDigest === inputs[0].appDigest,
      'Mixed or missing candidate',
    );
    assert(
      m.status === 'passed' || (id === 'E12' && m.status === 'pending-review'),
      'Invalid run',
    );
    assert(preview || m.review === 'approved', 'Unapproved source');
    if (id === bill || id === late) {
      assert.equal(m.input, 'column-subscription');
      verifySnapshot(m, m.afterSnapshot);
    }
  }
  verifySnapshot(byId.get(bill), byId.get(late));
  const live = byId.get('E12'),
    s1 = byId.get(channel);
  assert(
    live.ai === 'live' &&
      live.generation === 'settled' &&
      live.receipts?.explain?.readOnly &&
      live.receipts?.late?.readOnly &&
      live.receipts?.E12?.complete,
    'Missing live receipts',
  );
  assert(
    live.before === byId.get(bill).modelDigest &&
      live.after &&
      live.after !== live.before &&
      live.after === live.reopened &&
      s1.modelDigest === live.after &&
      s1.source.parentRun === live.runId,
    'Invalid subscription lineage',
  );
  assert(
    new Set(live.journeys).size === 3 &&
      live.assertions.some(
        (a) => a.label === 'export --verify' && a.status === 'passed',
      ),
  );
  for (const [origin, id] of edits)
    assert(
      byId.get(origin).shots.some((s) => s.id === id && s.status === 'passed'),
      'Missing shot ' + id,
    );
  return byId;
}
async function main(args) {
  const preview = args[0] === '--preview';
  if (preview) args.shift();
  const inputs = await Promise.all(
    args.map(async (run) => {
      assert.match(run, /^[0-9a-fTZ-]+$/);
      const m = JSON.parse(
        await readFile(path.join(output, run, 'manifest.json'), 'utf8'),
      );
      assert.equal(run, m.runId);
      return m;
    }),
  );
  const sources = validateSources(inputs, preview);
  const live = sources.get('E12');
  assert.equal(
    await treeDigest(
      path.join(output, live.runId, 'evidence/project/.evidence/model'),
    ),
    live.after,
  );
  const { runDir, manifest: m, save } = await createRun(overview, 'record');
  console.log(m.runId);
  try {
    Object.assign(m, {
      tools: await checkEncoder(),
      appDigest: live.appDigest,
      appVersion: live.appVersion,
      modelDigest: live.after,
      ai: 'snapshot',
      source: {
        task: 'R4',
        snapshot: 'S0 → S1',
        evidence: ['E02', 'E03', 'E04', 'E05', 'E10', 'E12'],
        preview,
        parents: args,
      },
    });
    for (const [i, [origin, id, offset, seconds]] of edits.entries()) {
      const parent = sources.get(origin),
        shot = parent.shots.find((s) => s.id === id),
        cue = overview.cues[i];
      const file = 'clips/' + id + '.mp4';
      assert.equal(shot.file, file);
      const input = path.join(output, parent.runId, file),
        dest = path.join(runDir, file);
      assert.equal(await fileDigest(input), shot.video.sha256);
      assert(shot.video.seconds + 0.1 >= offset + seconds);
      if (!offset && Math.abs(shot.video.seconds - seconds) < 0.05)
        await copyFile(input, dest);
      else
        await exec('ffmpeg', [
          '-v',
          'error',
          '-nostdin',
          '-ss',
          String(offset),
          '-i',
          input,
          '-t',
          String(seconds),
          '-an',
          '-c:v',
          'libx264',
          '-crf',
          '17',
          dest,
        ]);
      const { stdout } = await exec('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'stream=duration',
        '-of',
        'csv=p=0',
        dest,
      ]);
      m.shots.push({
        id,
        file,
        status: 'passed',
        from: { run: parent.runId, sha256: shot.video.sha256, offset, seconds },
        video: {
          seconds: Number(stdout.trim()),
          sha256: await fileDigest(dest),
        },
        captions: { zh: [cue.zh].flat(), en: [cue.en].flat() },
      });
    }
    m.assertions.push({
      label: 'Source hashes and continuity',
      status: 'passed',
    });
    m.status = 'passed';
  } catch (e) {
    m.status = 'failed';
    m.error = summary(e);
    throw e;
  } finally {
    m.finishedAt = new Date().toISOString();
    await save();
  }
}
if (import.meta.main) await main(process.argv.slice(2));
