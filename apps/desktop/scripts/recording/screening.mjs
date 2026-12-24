import assert from 'node:assert/strict';
import {
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { output } from './runtime/manifest.mjs';
import { fileDigest } from './runtime/workspace.mjs';

const extensions = ['.mp4', '.jpg', '.zh-CN.vtt', '.en.vtt'];

// Keep the editorial boundaries here. Never render free text from a private report.
const scenes = [
  [
    'overview',
    '订阅与开通',
    'From payment to access',
    '已有订阅示例 · AI 核对及新增渠道实录，等待时间已剪短。',
    'Subscription example with live AI review and edits. Waiting time shortened.',
  ],
  [
    'draft-review',
    '采购模型起草与复核',
    'Drafting a procurement model',
    '从空白起草并在副本中确认交付口径。',
    'A live draft followed by a review on an isolated copy.',
  ],
  [
    'subscription-proof',
    '39 元订阅的到账凭证',
    'Proof of a ¥39 payment',
    '本地推演 · 核对第三方代付与预付账户的到账凭证及开通步骤。未连接订阅后端。',
    'Local replay of third-party and prepaid payments through activation. No subscription backend was tested.',
  ],
  [
    'payment-channel',
    '新增支付渠道',
    'Adding a payment channel',
    'AI 新增云桥支付后，在同一份模型中核对三条旅程和交付契约。',
    'A live AI edit adds Yunqiao. All three journeys use the same saved model.',
  ],
  [
    'story-whatif',
    '到账确认超时',
    'A late payment confirmation',
    '本地推演 · 第三方代付逾期会中断后续步骤。超期拒收用例来自预付账户清单，未发送 HTTP 请求。',
    'Local replay of a late third-party confirmation. The rejection case belongs to the prepaid test plan. No HTTP request was sent.',
  ],
  [
    'royalty',
    '两笔订阅与 8.40 元版税',
    'Two payments and ¥8.40 in royalties',
    '本地推演 · 核对两笔到账、分成、预付款抵扣和结算回执。未发生真实转账。',
    'Local replay of two payments, the royalty calculation, the advance and the settlement receipt. No funds were transferred.',
  ],
  [
    'discontinued-refund',
    '断更后的退款与责任',
    'Refunds after publication stops',
    '本地推演 · 区分读者退款与作者赔付。交稿截止日存在 8 月 14 日与 15 日两种表述，待业务复核。',
    'Local replay of reader refunds and author liability. The submission deadline still needs review. The clock says August 14 and the narration says August 15.',
  ],
  [
    'http-acceptance',
    '付款确认的 HTTP 验收',
    'HTTP checks for payment confirmation',
    '通过本地 HTTP 服务签约、发起付款并确认总额 500。提交只读总额时，服务返回 422。CLI 独立复核。',
    'The local HTTP service signs the agreement, accepts the payment request and confirms a total of 500. A request that sets the read-only total receives 422. The CLI checks both outcomes independently.',
  ],
  [
    'freight',
    '晚到 26 小时的运费结算',
    'Freight delivered 26 hours late',
    '本地推演 · CLI 连接指定的结算与上游服务，验证签收后的结算。',
    'Local replay. The CLI uses the supplied settlement and upstream services to verify settlement after signoff.',
  ],
  [
    'enterprise-overview',
    '远山制造：企业与合作方',
    'Yuanshan: trading partners',
    '桌面实录 · 同一企业的不同合同角色。',
    'Desktop recording of the same company in different roles.',
  ],
  [
    'enterprise-financing',
    '筹资与设备付款',
    'Financing and equipment',
    '桌面实录 · 到账和设备付款凭证，非真实转账。',
    'Desktop example receipts, not real transfers.',
  ],
  [
    'enterprise-procurement',
    '原料赊购与入库',
    'Buying on credit',
    '桌面实录 · 入库确认与付款义务。',
    'Desktop receipts and amounts payable.',
  ],
  [
    'enterprise-production',
    '生产与工资核定',
    'Production and payroll',
    '桌面实录 · 领料、核薪与完工成本。',
    'Desktop material, wage and production records.',
  ],
  [
    'enterprise-sales',
    '销售与合格验收',
    'Sales and acceptance',
    '桌面实录 · 签约、交付与验收，未计入回款。',
    'Desktop sale through acceptance, before collection.',
  ],
  [
    'enterprise-accounting',
    '账簿与财务报表',
    'Ledger and statements',
    '先查桌面财务交接，再查案例账簿实算，非 Evidence 自动出表。',
    'Desktop handoff followed by the case ledger, not native Evidence statements.',
  ],
  [
    'enterprise-whatif',
    '远山制造：到期只收到 40 万元',
    'Yuanshan: Only ¥400k received by the deadline',
    '离线桌面推演 · 区分影响分析与已建部分回款故事。货款和工资仍到期，无法同时付清。未执行 HTTP 验收。',
    'Offline desktop replay. The impact analysis and the authored partial-payment branch are distinct. Both bills remain due, but there is not enough cash to pay both. No HTTP acceptance test was run.',
  ],
  [
    'enterprise-recovery',
    '临时融资与清偿',
    'Bridge financing',
    '桌面实录 · 切换到已建补救故事，未替原回款执行付款。',
    'Separate desktop stories, not payments executed by the original branch.',
  ],
  [
    'enterprise-delivery',
    '验收契约与 HTTP 实测',
    'Contracts and HTTP evidence',
    '桌面验收计划与本机 HTTP 实测分列。实际拒绝手填利润，自动派生计划检查收入。',
    'The local service rejects a profit override. The separate generated test plan checks revenue.',
  ],
  [
    'enterprise-distribution',
    '利润分配条件',
    'Dividend decisions',
    '桌面实录 · 两种独立留存假设。',
    'Two independent desktop examples of retaining profit.',
  ],
];

async function isDirectory(dir) {
  assert(
    (await lstat(dir)).isDirectory(),
    'Expected a directory, not a symlink',
  );
}

async function collect(root, staging, runs) {
  const clips = new Map();
  for (const run of runs) {
    assert.match(run, /^[0-9a-fTZ-]+$/);
    const dir = path.join(root, run);
    await isDirectory(dir);
    await isDirectory(path.join(dir, 'publish'));
    const report = path.join(dir, 'review.json');
    assert((await lstat(report)).isFile());
    const review = JSON.parse(await readFile(report, 'utf8'));
    const { scene, seconds, assets } = review;
    assert.equal(review.run, run);
    assert(
      scenes.some(([id, , , scope]) => scope && scene === id),
      'Unknown or unsupported scene',
    );
    assert(!clips.has(scene), 'Duplicate scene');
    assert(Number.isFinite(seconds) && seconds > 0 && seconds <= 120);
    const files = extensions.map((ext) => scene + ext);
    assert.deepEqual(Object.keys(assets).sort(), [...files].sort());
    for (const file of files) {
      const src = path.join(dir, 'publish', file);
      const dest = path.join(staging, file);
      const stat = await lstat(src);
      assert(
        stat.isFile() && stat.size > 0 && stat.size === assets[file].bytes,
        'Invalid asset ' + file,
      );
      await copyFile(src, dest);
      assert.equal(
        await fileDigest(dest),
        assets[file].sha256,
        'Digest mismatch ' + file,
      );
    }
    // Chromium blocks file:// sibling text tracks. Embed the verified bytes only.
    const tracks = await Promise.all(
      files
        .slice(2)
        .map(async (f) =>
          (await readFile(path.join(staging, f))).toString('base64'),
        ),
    );
    clips.set(scene, {
      seconds: Math.round(seconds),
      tracks,
      run,
      overBudget: review.overBudget,
    });
  }
  return clips;
}

const style = `
*{box-sizing:border-box}
body{margin:0;background:#eef2f1;color:#172c2b;font:16px/1.55 system-ui,sans-serif}
header,main{width:min(1360px,94%);margin:auto}
header,aside,footer{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header{padding:22px 0;border-bottom:1px solid #bfcecd}
header strong{letter-spacing:-.04em;font-size:24px}header a{margin-left:auto}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,29%);gap:24px;padding:24px 0}
a{color:#00544d;text-underline-offset:4px}
video{display:block;width:100%;aspect-ratio:16/10;background:#111b1c;border-radius:12px}
h1{font-size:clamp(22px,2vw,32px);line-height:1.25;margin:18px 0 10px;letter-spacing:-.025em}
p{margin:8px 0;color:#42555a;max-width:72ch}
nav{display:grid;gap:6px;align-content:start;font-size:15px}
nav>*{display:flex;align-items:center;gap:12px;padding:13px;border-radius:8px;text-decoration:none}
nav a{background:white}nav a:hover{background:#d4e3df}nav a[aria-current]{background:#034e48;color:white}
nav span{color:#566668}nav small,nav b{font-variant-numeric:tabular-nums}nav small{margin-left:auto;white-space:nowrap}
button,select{font:inherit;border:1px solid #c4d0cf;background:white;color:#10433c;padding:7px 12px;border-radius:8px;cursor:pointer}
aside{justify-content:space-between;margin-top:12px}footer{margin-top:18px;color:#536363;font-size:13px;overflow-wrap:anywhere}
em{color:#8b4813;background:#ffebcd;padding:4px 9px;border-radius:6px;font-size:13px;font-style:normal}
@media(max-width:820px){main{grid-template-columns:1fr;gap:16px}header{padding:12px 0;gap:10px}header strong{font-size:20px}header,aside{font-size:14px}main{padding:14px 0}nav>*{padding:11px}footer{gap:6px}}
`;

const player = `
const clips = Array.from(document.querySelectorAll('article'));
const menu = document.querySelector('select');
let current;
function subtitles() {
  for (const track of current.textTracks)
    track.mode = track.language === menu.value ? 'showing' : 'disabled';
}
function select() {
  const selected = clips.find(c => c.id === location.hash.slice(1)) || clips[0];
  if (current && !selected.contains(current)) current.pause();
  for (const clip of clips) clip.hidden = clip !== selected;
  current = selected.querySelector('video');
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + selected.id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  const link = document.querySelector('header a');
  link.hash = selected.id;
  subtitles();
  window.scrollTo(0,0);
}
menu.onchange = subtitles;
for (const video of document.querySelectorAll('video')) {
  video.textTracks.onchange = () => {
    if (video === current)
      menu.value = Array.from(video.textTracks).find(t => t.mode === 'showing')?.language || '';
  };
}
document.querySelector('button').onclick = () => {
  if (current.requestFullscreen) current.requestFullscreen();
  else current.webkitEnterFullscreen?.();
};
window.onhashchange = select;
select();
`;

function html(clips, english) {
  const t = (zh, en) => (english ? en : zh);
  const nav = [],
    articles = [];
  for (const [i, [scene, zh, en, scope, scopeEn]] of scenes.entries()) {
    const title = t(zh, en);
    const name = `<b>${String(i).padStart(2, '0')}</b> ${title}`;
    const item = clips.get(scene);
    if (!item) {
      nav.push(`<span>${name}<small>${t('缺片', 'Missing')}</small></span>`);
      continue;
    }
    const { tracks, seconds, run, overBudget } = item;
    nav.push(
      `<a href="#${scene}">${name}<small>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}</small></a>`,
    );
    articles.push(`<article hidden id="${scene}">
      <video controls playsinline preload="none" poster="${scene}.jpg" src="${scene}.mp4" aria-label="${title}">
        <track kind="subtitles" srclang="zh-CN" label="中文" src="data:text/vtt;base64,${tracks[0]}">
        <track kind="subtitles" srclang="en" label="English" src="data:text/vtt;base64,${tracks[1]}">
      </video>
      <h1>${name}</h1><p>${t(scope, scopeEn)}</p>
      <footer>${t('参考示例 · 中文界面', 'Reference example · Chinese UI')} · ${run}
      ${overBudget ? '<em>' + t('文件超出建议大小', 'Over size budget') + '</em>' : ''}</footer>
    </article>`);
  }
  return `<!doctype html>
<html lang="${t('zh-CN', 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Evidence · ${t('内部审片', 'Internal screening')}</title><style>${style}</style></head>
<body><header><strong>Evidence</strong> ${t('内部审片', 'Internal screening')} · ${clips.size}/${scenes.length}
<em>${t('待复核 · 未发布', 'Review pending')}</em><a href="${t('en', 'index')}.html">${t('English', '中文')}</a></header>
<main><div>${articles.join('')}
<aside><label>${t('字幕', 'Subtitles')} <select><option value="zh-CN">中文</option><option value="en" ${english ? 'selected' : ''}>English</option><option value="">${t('关闭', 'Off')}</option></select></label>
<button type="button">${t('全屏', 'Fullscreen')}</button></aside>
<p>${t('请核对业务结论、隐私、字幕同步与播放效果。缺片不计入审片范围。', 'Check the business claims, privacy, caption timing and playback. Missing clips are outside this review.')}</p></div>
<nav aria-label="${t('审片目录', 'Screening list')}">${nav.join('')}</nav></main>
<script>${player}</script></body></html>`;
}

export async function screening(runs, root = output) {
  assert(runs.length, 'Provide at least one run ID');
  await isDirectory(root);
  const dest = path.join(root, 'screening');
  await mkdir(dest, { recursive: true, mode: 0o700 });
  await isDirectory(dest);
  const staging = await mkdtemp(path.join(dest, '.stage-'));
  try {
    const clips = await collect(root, staging, runs);
    for (const [file, english] of [
      ['index.html', false],
      ['en.html', true],
    ])
      await writeFile(path.join(staging, file), html(clips, english), {
        mode: 0o600,
      });
    for (const scene of clips.keys())
      for (const ext of extensions)
        await rename(
          path.join(staging, scene + ext),
          path.join(dest, scene + ext),
        );
    for (const file of ['index.html', 'en.html'])
      await rename(path.join(staging, file), path.join(dest, file));
    // A narrower rerun must not leave a previous scene in the screening set.
    for (const [scene, , , scope] of scenes)
      if (scope && !clips.has(scene))
        for (const ext of extensions)
          await rm(path.join(dest, scene + ext), { force: true });
    return dest;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
if (import.meta.main) console.log(await screening(process.argv.slice(2)));
