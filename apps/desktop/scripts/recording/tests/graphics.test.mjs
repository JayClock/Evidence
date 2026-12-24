import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { planGraphics } from '../production/title-card.mjs';
import { transitionOpacity } from '../production/transition.mjs';

const width = 1920;
const height = 1080;
const original = [12, 100, 133, 255];
const digest = (char) => char.repeat(64);
const review = {
  reviewer: 'fixture-reviewer',
  reviewedAt: '2026-07-01T00:00:00Z',
  sha256: digest('f'),
};
const basis = [
  {
    run: 'fixture',
    scene: 'sample',
    shot: 'goods',
    type: 'ledger',
    sha256: digest('a'),
    review,
  },
  {
    run: 'fixture',
    scene: 'sample',
    shot: 'forecast',
    type: 'simulation',
    sha256: digest('b'),
    review,
  },
];
const footage = { type: 'desktop', scene: 'sample' };
const graphicSource = { type: 'graphic', scene: 'sample', basis };
const cut = (overrides) => ({
  id: 'sample-cut',
  inFrame: 80,
  outFrame: 100,
  source: footage,
  annotations: [],
  transition: { type: 'cut', frames: 0 },
  ...overrides,
});

function surface() {
  const ctx = createCanvas(width, height).getContext('2d');
  ctx.fillStyle = 'rgb(12, 100, 133)';
  ctx.fillRect(0, 0, width, height);
  const draws = [];
  const nativeFill = ctx.fillText.bind(ctx);
  ctx.fillText = (text, x, y) => {
    draws.push({ text, x, y, font: ctx.font });
    nativeFill(text, x, y);
  };
  return { ctx, draws };
}

function pixel(ctx, x, y) {
  return Array.from(ctx.getImageData(x, y, 1, 1).data);
}

function changedBounds(ctx, targets) {
  const { data } = ctx.getImageData(0, 0, width, height);
  const bounds = { left: width, top: height, right: 0, bottom: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (
        data[p] === original[0] &&
        data[p + 1] === original[1] &&
        data[p + 2] === original[2]
      )
        continue;
      if (
        y < 195 ||
        y >= 885 ||
        targets.some(
          (target) =>
            x >= target.x &&
            x < target.x + target.width &&
            y >= target.y &&
            y < target.y + target.height,
        )
      ) {
        assert.fail(`Overlay touched protected pixel (${x}, ${y})`);
      }
      bounds.left = Math.min(bounds.left, x);
      bounds.top = Math.min(bounds.top, y);
      bounds.right = Math.max(bounds.right, x + 1);
      bounds.bottom = Math.max(bounds.bottom, y + 1);
    }
  }
  return bounds;
}

const annotation = (text, inFrame = 3, outFrame = 7) => ({
  text,
  inFrame,
  outFrame,
});

test('callouts use cut-local half-open intervals and keep clear of protected footage and subtitle bands', () => {
  const text = 'Reviewed note: multiply the recorded count by the unit price.';
  const targets = [{ x: 0, y: 345, width: 1880, height: 540 }];
  const draw = planGraphics(cut({ annotations: [annotation(text)] }));
  for (const frame of [2, 7, 20]) {
    const { ctx, draws } = surface();
    draw(ctx, frame, targets);
    assert.deepEqual(draws, []);
    assert.deepEqual(changedBounds(ctx, targets), {
      left: width,
      top: height,
      right: 0,
      bottom: 0,
    });
  }
  for (const frame of [3, 6]) {
    const { ctx, draws } = surface();
    ctx.translate(7, 11);
    draw(ctx, frame, targets);
    assert.equal(draws.map(({ text }) => text).join(' '), text);
    const bounds = changedBounds(ctx, targets);
    assert.ok(
      bounds.left < bounds.right && bounds.top >= 195 && bounds.bottom <= 345,
    );
    assert.equal(ctx.getTransform().e, 7);
    assert.equal(ctx.getTransform().f, 11);
  }
});

test('overlapping callouts wrap inside the narrow unprotected corridor, or reject a covered frame', () => {
  const text =
    'Reviewed source records quantities, such as −13.75, and units separately.';
  const draw = planGraphics(
    cut({
      annotations: [annotation(text), annotation('Source: local ledger', 4, 6)],
    }),
  );
  const targets = [
    { x: 0, y: 0, width: 740, height },
    { x: 1130, y: 0, width: 790, height },
  ];
  const { ctx, draws } = surface();
  draw(ctx, 5, targets);
  const bounds = changedBounds(ctx, targets);
  assert.ok(
    bounds.left >= 740 && bounds.right <= 1130 && bounds.top < bounds.bottom,
  );
  assert.equal(
    draws.map(({ text }) => text).join(' '),
    `${text} Source: local ledger`,
  );
  assert.ok(draws.some(({ text }) => text.includes('−13.75')));
  const textRows = draws.map(({ y }) => y).sort((a, b) => a - b);
  assert.ok(
    textRows.every((y, index) => !index || y - textRows[index - 1] >= 32),
  );
  assert.throws(
    () => draw(ctx, 5, [{ x: 0, y: 0, width, height }]),
    /sample-cut, frame 5: No room/,
  );
});

const title = {
  type: 'title',
  title: 'Materials on hand',
  kicker: 'Chapter 2',
  subtitle: 'Recorded quantities and their units',
  sourceLabel: 'Reviewed inventory printout',
};

test('a reviewed title card replaces footage and visibly credits its actual source kinds', () => {
  const { ctx, draws } = surface();
  const draw = planGraphics(cut({ source: graphicSource, graphic: title }));
  draw(ctx, 20, []);
  assert.deepEqual(pixel(ctx, width - 1, height - 1), original);
  draw(ctx, 0, [{ x: 0, y: 0, width, height }]);
  assert.notDeepEqual(pixel(ctx, 0, 0), original);
  assert.notDeepEqual(pixel(ctx, width - 1, height - 1), original);
  const copy = draws.map(({ text }) => text);
  assert.ok(copy.includes('POST-PRODUCTION GRAPHIC'));
  assert.ok(
    copy.includes(title.kicker) &&
      copy.includes(title.title) &&
      copy.includes(title.subtitle),
  );
  assert.ok(
    copy.includes(
      `ledger recording / offline simulation · ${title.sourceLabel}`,
    ),
  );
  assert.ok(draws.every(({ y }) => y >= 195 && y < 885));
});

test('cards fail closed on missing review, conflicting copy, an unsafe source label or a real source', () => {
  for (const source of [
    footage,
    { ...graphicSource, basis: [] },
    {
      ...graphicSource,
      basis: [{ ...basis[0], review: undefined }],
    },
    { ...graphicSource, basis: [{ ...basis[0], type: 'graphic' }] },
  ]) {
    assert.throws(
      () => planGraphics(cut({ source, graphic: title })),
      /sample-cut: .*(reviewed original|reviewed original basis)/,
    );
  }
  assert.throws(
    () =>
      planGraphics(
        cut({
          source: graphicSource,
          graphic: title,
          annotations: [annotation('Reviewed footage note')],
        }),
      ),
    /sample-cut: A full-frame card cannot also have footage annotations/,
  );
  assert.throws(
    () =>
      planGraphics(
        cut({
          source: graphicSource,
          graphic: {
            ...title,
            sourceLabel: 'http://localhost/private-source',
          },
        }),
      ),
    /sample-cut: Unsafe or empty graphic source label/,
  );
});

function comparison({ unit, measure, amounts, secondRow = false }) {
  return {
    type: 'comparison',
    title: 'Two reviewed scenarios',
    subtitle: 'Compare like for like',
    columns: ['Recorded plan', 'Alternative plan'].map((label, basisIndex) => ({
      basisIndex,
      label,
      sourceLabel: `${label} worksheet`,
      baseline: 'revision G',
      asOf: 'week 12 close',
      paymentBasis: 'received by cutoff',
      values: [
        { measure, unit, amount: amounts[basisIndex] },
        ...(secondRow
          ? [
              {
                measure: 'Pending dispatch',
                unit: 'crates',
                amount: basisIndex ? '4' : '2',
              },
            ]
          : []),
      ],
    })),
  };
}

for (const { unit, measure, amounts, expected, secondRow } of [
  {
    unit: 'EUR',
    measure: 'Projected remainder',
    amounts: ['+875.50', '-31.25'],
    expected: ['+875.50', '−31.25'],
    secondRow: true,
  },
  {
    unit: 'kg',
    measure: 'Net delivery variance',
    amounts: ['−500', '0.00'],
    expected: ['−500', '0.00'],
  },
]) {
  test(`comparison displays reviewed values, signed precision, and the shared basis in ${unit}`, () => {
    const graphic = comparison({ unit, measure, amounts, secondRow });
    const { ctx, draws } = surface();
    planGraphics(cut({ source: graphicSource, graphic }))(ctx, 10, []);
    const row = draws.find(({ text }) => text === measure);
    const values = expected.map((amount) =>
      draws.find(({ text }) => text === `${amount} ${unit}`),
    );
    assert.ok(row && values[0] && values[1]);
    assert.ok(row.x < values[0].x && values[0].x < values[1].x);
    assert.equal(values[0].y, values[1].y);
    assert.ok(
      draws.some(({ text }) =>
        /Baseline: revision G.*As of: week 12 close.*Payment basis: received by cutoff/.test(
          text,
        ),
      ),
    );
    assert.ok(
      draws.some(
        ({ text }) => text === 'ledger recording · Recorded plan worksheet',
      ),
    );
    assert.ok(
      draws.some(
        ({ text }) =>
          text === 'offline simulation · Alternative plan worksheet',
      ),
    );
    assert.ok(draws.every(({ y }) => y >= 195 && y < 885));
    if (secondRow) assert.ok(draws.some(({ text }) => text === '4 crates'));
  });
}

test('comparison refuses conflicting reviewed bases, cutoff time, payment scope, rows and units', () => {
  const fixture = () =>
    comparison({
      unit: 'L',
      measure: 'Delivered volume',
      amounts: ['+90', '-13'],
    });
  for (const [field, value] of [
    ['baseline', 'revision H'],
    ['asOf', 'week 13 close'],
    ['paymentBasis', 'invoiced'],
  ]) {
    const graphic = fixture();
    graphic.columns[1][field] = value;
    assert.throws(
      () => planGraphics(cut({ source: graphicSource, graphic })),
      new RegExp(`sample-cut: .*${field}`),
    );
  }
  for (const [field, value] of [
    ['unit', 'kg'],
    ['measure', 'Forecast outflow'],
    ['amount', '-13 L'],
  ]) {
    const graphic = fixture();
    graphic.columns[1].values[0][field] = value;
    assert.throws(
      () => planGraphics(cut({ source: graphicSource, graphic })),
      /sample-cut: .*(measure or unit differs|decimal text)/,
    );
  }
  const graphic = fixture();
  graphic.columns[0].basisIndex = 2;
  assert.throws(
    () => planGraphics(cut({ source: graphicSource, graphic })),
    /sample-cut: .*reviewed basis index/,
  );
  const source = {
    ...graphicSource,
    basis: basis.map((entry, i) => ({
      ...entry,
      case: { caseCommit: String(i) },
    })),
  };
  assert.throws(
    () => planGraphics(cut({ source, graphic: fixture() })),
    /sample-cut: .*different reviewed case provenance/,
  );
});

test('mixed Chinese and English text uses a local font or fails with offline setup instructions', () => {
  const { ctx, draws } = surface();
  const graphic = {
    ...title,
    title: '库存 / Inventory',
    sourceLabel: '本地清单',
  };
  try {
    planGraphics(cut({ source: graphicSource, graphic }))(ctx, 0, []);
  } catch (error) {
    assert.match(
      error.message,
      /sample-cut, frame 0: No offline Chinese font found; install Noto Sans CJK SC/,
    );
    assert.deepEqual(draws, []);
    return;
  }
  assert.ok(
    draws.some(({ text }) => text === '后期图解 / POST-PRODUCTION GRAPHIC'),
  );
  assert.ok(
    draws.some(
      ({ text, font }) => text === graphic.title && font.includes('"'),
    ),
  );
  assert.ok(draws.some(({ text }) => text.includes(graphic.sourceLabel)));
});

test('a hard cut and disabled dissolves preserve complete opacity without changing overlap frames', () => {
  const transition = Object.freeze({ type: 'dissolve', frames: 3 });
  const incoming = Object.freeze(cut({ atFrame: 17, transition }));
  assert.deepEqual(
    [0, 1, 2, 3, 19].map((i) => transitionOpacity(incoming, i)),
    [0.25, 0.5, 0.75, 1, 1],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 19].map((i) => transitionOpacity(incoming, i, false)),
    [1, 1, 1, 1, 1],
  );
  assert.equal(incoming.atFrame + incoming.outFrame - incoming.inFrame, 37);
  assert.equal(transitionOpacity(cut({}), 0), 1);
  assert.equal(
    transitionOpacity(cut({ transition: { type: 'dissolve', frames: 1 } }), 0),
    0.5,
  );
});
