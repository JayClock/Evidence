const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;
const MARK_HOLD = 60;
const CAMERA_TRAVEL = 12;
const POINTER_HOLD = 12;
const POINTER_INTERPOLATE = 8;
const CLICK_PULSE = 5;
const MAX_ZOOM = 1.8;
const CAMERA_MARGIN = 32;
const CSS_TOLERANCE = 1;

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const mix = (a, b, t) => a + (b - a) * t;
const positive = (n) => Number.isFinite(n) && n > 0;
const hasPoint = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const hasBox = (r) => hasPoint(r) && positive(r.width) && positive(r.height);
const right = (r) => r.x + r.width;
const bottom = (r) => r.y + r.height;

function contains(outer, inner, tolerance = 0) {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    right(inner) <= right(outer) + tolerance &&
    bottom(inner) <= bottom(outer) + tolerance
  );
}

function intersection(x, y, r, b, width = WIDTH, height = HEIGHT) {
  x = Math.max(x, 0);
  y = Math.max(y, 0);
  r = Math.min(r, width);
  b = Math.min(b, height);
  return r > x && b > y ? { x, y, width: r - x, height: b - y } : null;
}

function union(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(right(a), right(b)) - x,
    height: Math.max(bottom(a), bottom(b)) - y,
  };
}

function viewportChanged(previous, current) {
  return (
    previous &&
    hasBox(current) &&
    (previous.x !== current.x ||
      previous.y !== current.y ||
      previous.width !== current.width ||
      previous.height !== current.height ||
      previous.scale !== current.scale ||
      previous.devicePixelRatio !== current.devicePixelRatio)
  );
}

// The visual viewport describes the *visible* CSS span, already divided by
// visual zoom. Fitting that span into the raw raster accounts for recording
// resolution and DPR without applying either twice. A scrollbar may reduce
// one CSS dimension without changing the raster; never stretch that axis.
function sourceGeometry(action, width, height, fail) {
  const { viewport: view, pointer, visibleRect, rect } = action;
  if (
    !hasBox(view) ||
    !positive(view.scale) ||
    !positive(view.devicePixelRatio)
  )
    fail('invalid recorded visual viewport');
  const scale = Math.min(width / view.width, height / view.height);
  const x = (css) => (css - view.x) * scale;
  const y = (css) => (css - view.y) * scale;
  let point = null;
  let box = null;
  if (pointer !== null && pointer !== undefined) {
    if (
      !hasPoint(pointer) ||
      !contains(view, { ...pointer, width: 0, height: 0 }, CSS_TOLERANCE)
    )
      fail('pointer is outside the recorded visual viewport');
    point = {
      x: clamp(x(pointer.x), 0, width),
      y: clamp(y(pointer.y), 0, height),
    };
  }
  if (action.kind !== 'move') {
    if (
      !hasBox(rect) ||
      !hasBox(visibleRect) ||
      !contains(view, visibleRect, CSS_TOLERANCE) ||
      !contains(rect, visibleRect, CSS_TOLERANCE)
    )
      fail(
        action.reason
          ? `invalid visible target: ${action.reason}`
          : 'invalid or missing visible target',
      );
    if (
      action.kind === 'click' &&
      (!point ||
        !contains(
          visibleRect,
          { ...pointer, width: 0, height: 0 },
          CSS_TOLERANCE,
        ))
    )
      fail('click does not land within its visible target');
    box = intersection(
      x(visibleRect.x),
      y(visibleRect.y),
      x(right(visibleRect)),
      y(bottom(visibleRect)),
      width,
      height,
    );
    if (!box) fail('visible target is outside the source raster');
  } else if (!point) fail('pointer movement has no recorded position');
  return { point, box };
}

function framedImage(base, scale, box, zoom) {
  zoom = Math.max(
    1,
    Math.min(
      zoom,
      (WIDTH - 2 * CAMERA_MARGIN) / (box.width * scale),
      (HEIGHT - 2 * CAMERA_MARGIN) / (box.height * scale),
    ),
  );
  if (zoom === 1) return base;
  scale *= zoom;
  const width = base.width * zoom;
  const height = base.height * zoom;
  const axis = (size, output, center) =>
    size <= output
      ? (output - size) / 2
      : clamp(output / 2 - center * scale, output - size, 0);
  return {
    x: axis(width, WIDTH, box.x + box.width / 2),
    y: axis(height, HEIGHT, box.y + box.height / 2),
    width,
    height,
  };
}

function after(items, frame, key = 'frame') {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (items[mid][key] <= frame) low = mid + 1;
    else high = mid;
  }
  return low;
}

// Native Canvas camera values use sine ease-in-out: zero speed at both ends.
function ease(t) {
  return (1 - Math.cos(Math.PI * t)) / 2;
}

function cameraBeats(marks, clicks, base, scale, markZoom, lastFrame) {
  const beats = [];
  for (const mark of marks) {
    if (mark.frame >= mark.end) continue;
    const beat = beats.at(-1);
    // Overlapping marks often identify related figures. Keep them framed
    // together rather than panning from label to value and back.
    if (beat && mark.frame < beat.end) {
      beat.box = union(beat.box, mark.box);
      beat.end = Math.max(beat.end, mark.end);
    } else beats.push({ frame: mark.frame, end: mark.end, box: mark.box });
  }
  const clickBeats = [];
  for (const click of clicks) {
    const next = after(beats, click.frame);
    const previousMark = next > 0 ? beats[next - 1] : undefined;
    const nextMark = beats[next];
    // Zoom into an unmarked click only when there is room to approach and
    // retreat. Never hold its pre-click geometry over the resulting screen.
    const frame = Math.max(
      click.frame - CAMERA_TRAVEL,
      click.segmentStart,
      previousMark?.end ?? 0,
      clickBeats.at(-1)?.end ?? 0,
    );
    const end = Math.min(
      click.frame + CAMERA_TRAVEL,
      click.nextAction,
      nextMark?.frame ?? lastFrame,
      lastFrame,
    );
    if (
      click.frame - frame >= CAMERA_TRAVEL / 2 &&
      end - click.frame >= CLICK_PULSE
    )
      clickBeats.push({ frame, end, box: click.box, peak: click.frame });
  }
  beats.push(...clickBeats);
  beats.sort((a, b) => a.frame - b.frame);
  return beats.map(({ frame, end, box, peak }) => ({
    frame,
    end: Math.min(end, lastFrame),
    peak,
    image: framedImage(base, scale, box, peak === undefined ? markZoom : 1.3),
  }));
}

/** Plan overlays in cut-local frames; recorded time is relative to the source. */
export function planFocus(cut, { width, height, overlays = true }) {
  const { id, source, inFrame, outFrame, focus } = cut;
  const { scene, shot, actions = [] } = source;
  const fail = (message) => {
    const label = [scene, id, shot === id ? undefined : shot]
      .filter(Boolean)
      .join(' / ');
    throw new Error(`Focus ${label}: ${message}`);
  };
  const length = outFrame - inFrame;
  if (
    !Number.isSafeInteger(inFrame) ||
    inFrame < 0 ||
    !Number.isSafeInteger(outFrame) ||
    length <= 0
  )
    fail('invalid source in/out frames');
  if (
    !Number.isSafeInteger(width) ||
    width <= 0 ||
    !Number.isSafeInteger(height) ||
    height <= 0
  )
    fail('invalid source raster dimensions');
  if (
    focus !== undefined &&
    focus !== false &&
    (!focus ||
      typeof focus !== 'object' ||
      Array.isArray(focus) ||
      Object.keys(focus).some((key) => key !== 'mark' && key !== 'zoom') ||
      !Number.isSafeInteger(focus.mark) ||
      focus.mark < 0 ||
      (focus.zoom !== undefined &&
        (!Number.isFinite(focus.zoom) ||
          focus.zoom < 1 ||
          focus.zoom > MAX_ZOOM)))
  )
    fail(
      `expected false or { mark: nonnegative integer, zoom?: 1–${MAX_ZOOM} }`,
    );

  const scale = Math.min(WIDTH / width, HEIGHT / height);
  const base = {
    x: (WIDTH - width * scale) / 2,
    y: (HEIGHT - height * scale) / 2,
    width: width * scale,
    height: height * scale,
  };
  const lastFrame = length - 1;
  const panorama = {
    image: base,
    highlights: [],
    pointer: null,
    click: null,
    targets: [],
  };
  const checkFrame = (frame) => {
    if (!Number.isSafeInteger(frame) || frame < 0 || frame >= length)
      fail(`local frame ${frame} is outside [0, ${length})`);
  };
  const manual = focus !== undefined && focus !== false;
  const enabled = overlays && focus !== false;
  if (!enabled && !manual)
    return (frame) => {
      checkFrame(frame);
      return panorama;
    };

  const marks = [];
  const clicks = [];
  const samples = [];
  let openMark = 0;
  let markNumber = -1;
  let segmentStart = 0;
  let activeClick;
  let previousTime = -Infinity;
  let previousView;
  for (const action of actions) {
    const { kind, input, time, viewport } = action;
    if (!Number.isFinite(time) || time < 0 || time < previousTime)
      fail(
        'action times must be nonnegative source seconds in recording order',
      );
    previousTime = time;
    if (kind === 'mark') markNumber++;
    // Each output frame represents its right-open time bin. A click in the
    // final bin still belongs to this cut, but one at the out-point does not.
    const frame = Math.floor(time * FPS + 1e-8) - inFrame;
    if (frame < 0 || frame >= length) continue;
    const viewChanged = viewportChanged(previousView, viewport);
    if (hasBox(viewport)) previousView = viewport;
    const actionEndsFocus =
      kind === 'scroll' || kind === 'key' || kind === 'click';
    const press = kind === 'click' && input === 'pointer';
    if (viewChanged || actionEndsFocus) {
      for (; openMark < marks.length; openMark++) {
        marks[openMark].end = Math.min(marks[openMark].end, frame);
      }
      if (activeClick) {
        activeClick.nextAction = frame;
        activeClick = undefined;
      }
      if (enabled && (viewChanged || !press))
        samples.push({ frame, point: null });
    }
    if (viewChanged) segmentStart = frame;
    if (press && enabled) {
      const { box, point } = sourceGeometry(action, width, height, (error) =>
        fail(`click at ${time}s: ${error}`),
      );
      activeClick = { frame, point, box, segmentStart, nextAction: length };
      clicks.push(activeClick);
      samples.push({ frame, point });
    } else if (kind === 'mark' && (!manual || markNumber === focus.mark)) {
      const index = markNumber;
      const { box } = sourceGeometry(action, width, height, (error) =>
        fail(`mark ${index}: ${error}`),
      );
      marks.push({ frame, end: Math.min(frame + MARK_HOLD, length), box });
      if (enabled) samples.push({ frame, point: null });
    } else if (kind === 'move' && enabled) {
      const { point } = sourceGeometry(action, width, height, (error) =>
        fail(`pointer move at ${time}s: ${error}`),
      );
      samples.push({ frame, point });
    }
    if (actionEndsFocus) segmentStart = frame;
  }
  if (manual && !marks.some((mark) => mark.frame < mark.end))
    fail(`mark ${focus.mark} has no visible frame inside the cut`);
  if (!enabled)
    return (frame) => {
      checkFrame(frame);
      return panorama;
    };

  const beats = cameraBeats(
    marks,
    manual ? [] : clicks,
    base,
    scale,
    focus?.zoom ?? 1.45,
    lastFrame,
  );
  return (frame) => {
    checkFrame(frame);
    const beat = beats[after(beats, frame) - 1];
    let image = base;
    if (beat && frame > beat.frame && frame < beat.end && beat.image !== base) {
      const travel = Math.min(CAMERA_TRAVEL, (beat.end - beat.frame) / 2);
      const enter = beat.peak === undefined ? travel : beat.peak - beat.frame;
      const exit = beat.peak === undefined ? travel : beat.end - beat.peak;
      const t = ease(
        Math.min(1, (frame - beat.frame) / enter, (beat.end - frame) / exit),
      );
      image = {
        x: mix(base.x, beat.image.x, t),
        y: mix(base.y, beat.image.y, t),
        width: mix(base.width, beat.image.width, t),
        height: mix(base.height, beat.image.height, t),
      };
    }
    const s = image.width / width;
    const x = (p) => image.x + p * s;
    const y = (p) => image.y + p * s;
    const project = (box) =>
      intersection(x(box.x), y(box.y), x(right(box)), y(bottom(box)));
    const highlights = [];
    const targets = [];
    for (
      let i = after(marks, frame - MARK_HOLD);
      i < marks.length && marks[i].frame <= frame;
      i++
    ) {
      const mark = marks[i];
      if (frame >= mark.end) continue;
      const rect = project(mark.box);
      if (!rect) continue;
      const opacity = Math.min(
        1,
        (frame - mark.frame + 1) / 4,
        (mark.end - frame) / 4,
      );
      highlights.push({ rect, opacity });
      targets.push(rect);
    }

    const sampleIndex = after(samples, frame);
    const sample = samples[sampleIndex - 1];
    let pointer = null;
    if (sample?.point && frame - sample.frame < POINTER_HOLD) {
      const next = samples[sampleIndex];
      const t =
        next?.point && next.frame - sample.frame <= POINTER_INTERPOLATE
          ? (frame - sample.frame) / (next.frame - sample.frame)
          : 0;
      const px = x(t ? mix(sample.point.x, next.point.x, t) : sample.point.x);
      const py = y(t ? mix(sample.point.y, next.point.y, t) : sample.point.y);
      if (px >= 0 && px <= WIDTH && py >= 0 && py <= HEIGHT) {
        const dx = px > WIDTH - 24 ? -1 : 1;
        const dy = py > HEIGHT - 24 ? -1 : 1;
        const rect = intersection(
          px + Math.min(0, dx * 20) - 3,
          py + Math.min(0, dy * 24) - 3,
          px + Math.max(0, dx * 20) + 3,
          py + Math.max(0, dy * 24) + 3,
        );
        const overlaps = highlights.some(
          ({ rect: r }) =>
            rect.x < right(r) &&
            right(rect) > r.x &&
            rect.y < bottom(r) &&
            bottom(rect) > r.y,
        );
        if (!overlaps) {
          pointer = { x: px, y: py, dx, dy };
          targets.push(rect);
        }
      }
    }

    const press = clicks[after(clicks, frame) - 1];
    let click = null;
    if (
      press &&
      (frame === press.frame ||
        frame < Math.min(press.frame + CLICK_PULSE, press.nextAction))
    ) {
      const age = frame - press.frame;
      const px = x(press.point.x);
      const py = y(press.point.y);
      const radius = 12 + 3 * age;
      const extent = radius + 2;
      const ring = intersection(
        px - extent,
        py - extent,
        px + extent,
        py + extent,
      );
      if (
        ring &&
        (age === 0 || !highlights.some(({ rect }) => contains(rect, ring)))
      ) {
        click = {
          x: px,
          y: py,
          radius,
          opacity: 1 - age / CLICK_PULSE,
          pressed: age === 0,
        };
        targets.push(ring);
      }
      // A click samples the control before activation, not the new screen.
      if (age === 0) {
        const rect = project(press.box);
        if (rect) targets.push(rect);
      }
    }
    return { image, highlights, pointer, click, targets };
  };
}
