import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { planFocus } from '../production/focus.mjs';
import { captionLayout } from '../production/segments.mjs';
import { drawHighlight } from '../production/highlight.mjs';
import { drawPointer } from '../production/pointer.mjs';

const viewport = {
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  scale: 1,
  devicePixelRatio: 1,
};
const raster = { width: 1440, height: 900 };
const full = { x: 96, y: 0, width: 1728, height: 1080 };
const amount = { x: 1010, y: 490, width: 190, height: 32 };
const shot = { scene: 'manufacturing', shot: 'profit-review' };

function mark(frame, rect = amount, view = viewport) {
  return {
    kind: 'mark',
    time: frame / 30,
    viewport: view,
    rect,
    visibleRect: rect,
    pointer: null,
  };
}

test('reserve a stable subtitle band across a dissolve but restore full size at a hard cut', () => {
  const layer = (id, y, frames) => {
    const cut = {
      id,
      inFrame: 0,
      outFrame: 90,
      transition: { frames },
      source: { ...shot, actions: [mark(3, { ...amount, y })] },
    };
    return { cut, focus: planFocus(cut, raster) };
  };
  const layers = [
    layer('top', 1, 0),
    layer('low', 850, 8),
    layer('alone', 850, 0),
  ];
  assert.deepEqual(captionLayout(layers), {
    top: 'bottom',
    low: 'bottom',
    alone: 'top',
  });
  assert.deepEqual(
    layers.map((item) => item.reserve),
    [true, true, false],
  );
});

function move(frame, x, y, view = viewport) {
  return {
    kind: 'move',
    time: frame / 30,
    viewport: view,
    pointer: { x, y },
    rect: null,
    visibleRect: null,
  };
}

function click(frame, x, y, rect = amount, view = viewport) {
  return {
    ...mark(frame, rect, view),
    kind: 'click',
    input: 'pointer',
    pointer: { x, y },
  };
}

function plan(actions, cut = {}, options = {}) {
  return planFocus(
    {
      id: 'profit-cut',
      source: { ...shot, actions },
      inFrame: 0,
      outFrame: 120,
      ...cut,
    },
    { ...raster, ...options },
  );
}

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
}

function checkRect(rect, x, y, width, height) {
  assert.ok(rect);
  close(rect.x, x);
  close(rect.y, y);
  close(rect.width, width);
  close(rect.height, height);
}

test('fits the whole source at cut boundaries and eases into, holds and leaves a marked focus', () => {
  const state = plan([mark(10)]);
  assert.deepEqual(state(0).image, full);
  assert.deepEqual(state(10).image, full);
  const ramp = state(16).image;
  const hold = state(25).image;
  assert.ok(ramp.width > full.width && ramp.width < hold.width);
  assert.ok(
    state(11).image.width - full.width < state(17).image.width - ramp.width,
  );
  assert.ok(
    state(22).image.width - state(21).image.width <
      state(17).image.width - ramp.width,
  );
  assert.deepEqual(state(45).image, hold);
  assert.ok(
    state(69).image.width > full.width && state(69).image.width < ramp.width,
  );
  assert.deepEqual(state(70).image, full);
  assert.deepEqual(state(119).image, full);
  close(hold.width / hold.height, 1.6);
  assert.equal(state(9).highlights.length, 0);
  const { targets, highlights } = state(25);
  const { x, y, width } = hold;
  const scale = width / 1440;
  checkRect(
    highlights[0].rect,
    x + amount.x * scale,
    y + amount.y * scale,
    amount.width * scale,
    amount.height * scale,
  );
  assert.deepEqual(targets, [highlights[0].rect]);
  assert.deepEqual(state(70).targets, []);
  assert.equal(state(25).click, null);
});

test('clamps the camera at all four corners and preserves visible clipped targets', () => {
  for (const [x, y] of [
    [0, 0],
    [1380, 0],
    [0, 865],
    [1380, 865],
  ]) {
    const target = { x, y, width: 60, height: 35 };
    const state = plan(
      [
        {
          ...mark(5, target),
          rect: { x: x - 10, y: y - 10, width: 80, height: 55 },
        },
      ],
      { focus: { mark: 0, zoom: 1.8 } },
    )(25);
    const { image } = state;
    assert.ok(image.width > 1920 && image.height > 1080);
    close(image.width / image.height, 1.6);
    close(x === 0 ? image.x : image.x + image.width, x === 0 ? 0 : 1920);
    close(y === 0 ? image.y : image.y + image.height, y === 0 ? 0 : 1080);
    const scale = image.width / 1440;
    checkRect(
      state.targets[0],
      image.x + x * scale,
      image.y + y * scale,
      60 * scale,
      35 * scale,
    );
  }
});

test('uses visible viewport offset and raster span with non-default zoom and DPR', () => {
  const view = {
    x: 120,
    y: 85,
    width: 720,
    height: 450,
    scale: 2,
    devicePixelRatio: 2,
  };
  const rect = { x: 300, y: 200, width: 160, height: 28 };
  const state = plan(
    [mark(10, rect, view), click(35, 320, 214, rect, view)],
    { focus: { mark: 0, zoom: 1 } },
    { width: 2880, height: 1800 },
  );
  const { targets } = state(25);
  checkRect(
    targets[0],
    96 + (300 - 120) * 2.4,
    (200 - 85) * 2.4,
    160 * 2.4,
    28 * 2.4,
  );
  const { pointer, click: press, targets: clickTargets } = state(35);
  close(pointer.x, 96 + (320 - 120) * 2.4);
  close(pointer.y, (214 - 85) * 2.4);
  close(press.x, pointer.x);
  close(press.y, pointer.y);
  assert.deepEqual(clickTargets.at(-1), targets[0]);
});

test('does not stretch either coordinate axis when the visual viewport excludes a scrollbar', () => {
  const view = { ...viewport, width: 1425 };
  const state = plan([mark(3, amount, view)], { focus: { mark: 0, zoom: 1 } })(
    12,
  );
  checkRect(
    state.targets[0],
    96 + amount.x * 1.2,
    amount.y * 1.2,
    amount.width * 1.2,
    amount.height * 1.2,
  );
});

test('uses right-open cut-local frame bins, keeping final-bin clicks but excluding the out-point', () => {
  const state = plan(
    [
      mark(28),
      click(29.5, 1100, 506),
      move(33, 1020, 505),
      move(37, 1060, 505),
      click(39.3, 1070, 505),
      mark(45, { x: 200, y: 300, width: 90, height: 28 }),
      click(69.75, 1109, 506),
      click(70, 1120, 506),
    ],
    { inFrame: 30, outFrame: 70 },
  );
  assert.deepEqual(state(0).targets, []);
  assert.equal(state(2).pointer, null);
  const moved = state(5);
  close(moved.pointer.x, moved.image.x + (1040 * moved.image.width) / 1440);
  assert.equal(state(8).click, null);
  const { image, pointer, click: press, targets } = state(9);
  close(press.x, image.x + (1070 * image.width) / 1440);
  close(press.x, pointer.x);
  close(press.y, pointer.y);
  assert.ok(
    targets.some(
      (r) =>
        press.x >= r.x &&
        press.x <= r.x + r.width &&
        press.y >= r.y &&
        press.y <= r.y + r.height,
    ),
  );
  assert.equal(state(14).click, null);
  assert.equal(state(20).highlights.length, 1);
  const last = state(39);
  assert.deepEqual(last.image, full);
  close(last.click.x, 96 + 1109 * 1.2);
  assert.equal(last.click.pressed, true);
  assert.throws(() => state(40), /profit-cut.*outside \[0, 40\)/);
  assert.throws(() => state(1.5), /profit-cut.*local frame/);
});

test('frames overlapping marks together until scroll; a manual focus selects one original mark', () => {
  const second = { x: 1040, y: 505, width: 140, height: 42 };
  const events = [
    mark(2),
    mark(8, second),
    { kind: 'scroll', time: 40 / 30 },
    mark(44, { ...second, y: 320 }),
  ];
  const state = plan(events);
  const { highlights, targets } = state(21);
  assert.equal(highlights.length, 2);
  assert.deepEqual(
    targets,
    highlights.map(({ rect }) => rect),
  );
  assert.equal(state(39).highlights.length, 2);
  assert.deepEqual(state(40).targets, []);
  assert.deepEqual(state(40).image, full);
  assert.equal(state(43).highlights.length, 0);
  assert.equal(state(44).highlights.length, 1);
  const manual = plan(events, { inFrame: 7, focus: { mark: 1, zoom: 1 } });
  assert.deepEqual(manual(0).targets, []);
  checkRect(
    manual(10).targets[0],
    96 + 1040 * 1.2,
    505 * 1.2,
    140 * 1.2,
    42 * 1.2,
  );
  assert.deepEqual(manual(36).targets, []);
});

test('empty keyboard targets invalidate earlier geometry and never create a pointer or ring', () => {
  const state = plan([
    mark(5),
    move(14, 800, 400),
    {
      kind: 'key',
      input: 'keyboard',
      time: 16 / 30,
      pointer: null,
      visibleRect: null,
    },
    {
      kind: 'click',
      input: 'keyboard',
      time: 17 / 30,
      pointer: null,
      visibleRect: null,
    },
    mark(22),
    move(40, 1080, 508),
    click(45, 1080, 508),
  ]);
  assert.ok(state(15).pointer);
  for (const frame of [16, 17, 21]) {
    const s = state(frame);
    assert.deepEqual(s.image, full);
    assert.deepEqual(s.targets, []);
    assert.equal(s.pointer, null);
    assert.equal(s.click, null);
  }
  assert.ok(state(35).highlights.length);
  assert.equal(state(44).click, null);
  const s = state(45);
  assert.ok(s.click);
  assert.ok(s.targets.some((r) => r.width > 150));
  assert.equal(s.highlights.length, 0);
  assert.ok(state(46).click);
  assert.ok(state(46).targets.every((r) => r.width < 50));
  assert.deepEqual(state(57).targets, []);
});

test('zooms around an isolated real click but crops less for a wide marked region', () => {
  const state = plan([click(36, 1100, 506)]);
  assert.equal(state(30).click, null);
  assert.equal(state(35).pointer, null);
  const s = state(36);
  assert.ok(s.image.width > full.width);
  close(s.pointer.x, s.image.x + (1100 * s.image.width) / 1440);
  close(s.pointer.y, s.image.y + (506 * s.image.width) / 1440);
  assert.deepEqual(state(48).image, full);
  const broad = { x: 90, y: 120, width: 1280, height: 690 };
  const selected = plan([mark(5, broad)], { focus: { mark: 0, zoom: 1.8 } })(
    30,
  );
  assert.ok(selected.image.width < full.width * 1.3);
  close(selected.targets[0].width, (broad.width * selected.image.width) / 1440);
  close(
    selected.targets[0].height,
    (broad.height * selected.image.height) / 900,
  );
});

test('viewport changes end old mark and pointer tracks even without a scroll event', () => {
  const zoomed = {
    ...viewport,
    x: 100,
    y: 50,
    width: 720,
    height: 450,
    scale: 2,
  };
  const state = plan([mark(3), move(22, 400, 300), move(25, 305, 240, zoomed)]);
  const before = state(24);
  assert.equal(before.highlights.length, 1);
  close(before.pointer.x, before.image.x + (400 * before.image.width) / 1440);
  assert.equal(state(25).highlights.length, 0);
  assert.deepEqual(state(25).image, full);
  close(state(25).pointer.x, 96 + (305 - 100) * 2.4);
  close(state(25).pointer.y, (240 - 50) * 2.4);
});

test('native Canvas keeps marked values readable while the real click ring fades', () => {
  const first = { x: 600, y: 400, width: 180, height: 50 };
  const second = { x: 720, y: 425, width: 100, height: 50 };
  const state = plan([
    click(5, 600, 425, first),
    mark(6, first),
    mark(6, second),
    move(7, 612, 425),
  ]);
  const ctx = createCanvas(1920, 1080).getContext('2d');
  const white = [255, 255, 255, 255];
  function paint(frame) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 1920, 1080);
    const s = state(frame);
    drawHighlight(ctx, s);
    drawPointer(ctx, s);
    return s;
  }
  const pixel = (x, y) => [
    ...ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data,
  ];
  const press = paint(5).click;
  assert.notDeepEqual(pixel(press.x - press.radius, press.y), white);
  assert.equal(state(6).pointer, null);
  const s = paint(7);
  assert.equal(s.pointer, null);
  const { x, y, radius } = s.click;
  assert.notDeepEqual(pixel(x - radius, y), white);
  assert.deepEqual(pixel(x + radius, y), white);
  const overlap = s.highlights[1].rect;
  assert.deepEqual(pixel(overlap.x + 12, overlap.y + 12), white);
  assert.notDeepEqual(pixel(10, 10), white);
});

test('switches off overlays and reports invalid selections and stale geometry by shot', () => {
  const actions = [mark(5), click(10, 1120, 504)];
  const off = {
    image: full,
    highlights: [],
    pointer: null,
    click: null,
    targets: [],
  };
  assert.deepEqual(plan(actions, { focus: false })(10), off);
  assert.deepEqual(plan(actions, {}, { overlays: false })(10), off);
  assert.throws(
    () => plan(actions, { focus: { mark: 1 } }),
    /profit-cut.*profit-review.*mark 1/,
  );
  assert.throws(
    () => plan(actions, { focus: { mark: -1 } }),
    /profit-cut.*nonnegative integer/,
  );
  assert.throws(
    () => plan(actions, { focus: { mark: 0, zoom: 2 } }),
    /profit-cut.*zoom/,
  );
  assert.throws(
    () => plan(actions, { inFrame: 6, focus: { mark: 0 } }),
    /profit-cut.*mark 0.*inside the cut/,
  );
  assert.throws(
    () => plan([mark(5, { ...amount, x: -20 })], { focus: { mark: 0 } }),
    /profit-review.*mark 0.*visible target/,
  );
  assert.throws(
    () => plan([{ ...mark(5), visibleRect: null, reason: 'detached' }]),
    /profit-review.*detached/,
  );
  assert.throws(
    () => plan([click(5, 200, 300)]),
    /profit-review.*click.*does not land/,
  );
});
