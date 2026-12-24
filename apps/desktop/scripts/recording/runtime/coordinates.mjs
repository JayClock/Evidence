const worldName = 'evidence-recording-coordinates';
const bindingName = '__evidenceRecordingAction';
const stopName = '__evidenceRecordingStop';

// Also runs in an isolated CDP world. All coordinates are layout-viewport CSS
// pixels; the visual viewport carries the offset and scale for raster mapping.
function geometry(target, mark = false) {
  const view = window.visualViewport;
  const viewport = {
    x: view.offsetLeft,
    y: view.offsetTop,
    width: view.width,
    height: view.height,
    scale: view.scale,
    devicePixelRatio: window.devicePixelRatio,
  };
  const box = (x, y, width, height) => ({ x, y, width, height });
  const result = { viewport, rect: null, visibleRect: null };
  if (target === document) {
    result.rect = result.visibleRect = box(
      viewport.x,
      viewport.y,
      viewport.width,
      viewport.height,
    );
    return result;
  }
  if (!target?.isConnected) return { ...result, reason: 'detached' };
  const visible = () =>
    target.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
      contentVisibilityAuto: true,
    });
  if (!visible()) return { ...result, reason: 'hidden or empty' };
  const clip = (bounds) => [
    Math.max(bounds.left, viewport.x),
    Math.max(bounds.top, viewport.y),
    Math.min(bounds.right, viewport.x + viewport.width),
    Math.min(bounds.bottom, viewport.y + viewport.height),
  ];
  const finish = (bounds, left, top, right, bottom) => {
    result.rect = box(bounds.x, bounds.y, bounds.width, bounds.height);
    if (!bounds.width || !bounds.height) result.reason = 'hidden or empty';
    else if (left >= right || top >= bottom)
      result.reason = 'outside the visible clip';
    else result.visibleRect = box(left, top, right - left, bottom - top);
    return result;
  };

  if (mark) {
    // Focus marks can wait for Chromium's own clipping calculation. Input
    // listeners must sample synchronously, before an action can remove its target.
    return new Promise((resolve) => {
      const observer = new IntersectionObserver(([entry]) => {
        clearTimeout(deadline);
        observer.disconnect();
        if (!target.isConnected) resolve({ ...result, reason: 'detached' });
        else if (!visible()) resolve({ ...result, reason: 'hidden or empty' });
        else {
          result.at = performance.timeOrigin + entry.time;
          resolve(
            finish(entry.boundingClientRect, ...clip(entry.intersectionRect)),
          );
        }
      });
      const deadline = setTimeout(() => {
        observer.disconnect();
        resolve({ ...result, reason: 'browser did not measure the target' });
      }, 1000);
      observer.observe(target);
    });
  }
  const bounds = target.getBoundingClientRect();
  let [left, top, right, bottom] = clip(bounds);
  const parent = (node) =>
    node.assignedSlot ?? node.parentElement ?? node.getRootNode().host;
  for (
    let node = parent(target);
    node && left < right && top < bottom;
    node = parent(node)
  ) {
    if (node === document.documentElement) break; // Already clipped to the viewport.
    const style = getComputedStyle(node);
    if (style.display === 'contents' || style.display === 'inline') continue;
    const clipX = style.overflowX !== 'visible';
    const clipY = style.overflowY !== 'visible';
    if (!clipX && !clipY) continue;
    const ancestor = node.getBoundingClientRect();
    const scaleX = node.offsetWidth ? ancestor.width / node.offsetWidth : 1;
    const scaleY = node.offsetHeight ? ancestor.height / node.offsetHeight : 1;
    if (clipX) {
      const x = ancestor.left + node.clientLeft * scaleX;
      left = Math.max(left, x);
      right = Math.min(right, x + node.clientWidth * scaleX);
    }
    if (clipY) {
      const y = ancestor.top + node.clientTop * scaleY;
      top = Math.max(top, y);
      bottom = Math.min(bottom, y + node.clientHeight * scaleY);
    }
  }
  return finish(bounds, left, top, right, bottom);
}

function observeDocument(measure, binding, stop) {
  // Scene selectors and pointer coordinates refer to the main page, not frames.
  if (window !== window.top) return;
  globalThis[stop]?.();
  const listeners = new AbortController();
  const options = { capture: true, passive: true, signal: listeners.signal };
  const control =
    'button,a[href],input,select,textarea,summary,[role="button"],[role="link"],[role="tab"],[role="treeitem"],[role="option"],[role^="menuitem"]';
  let pointer = null;
  let pending;
  let animation;

  function record(event, kind, target, point, details) {
    globalThis[binding](
      JSON.stringify({
        kind,
        at: performance.timeOrigin + event.timeStamp,
        ...measure(target),
        pointer: point,
        ...details,
      }),
    );
  }

  function targetOf(event) {
    const path = event.composedPath();
    return (
      path.find((node) => node instanceof Element && node.matches(control)) ??
      path[0]
    );
  }

  function flush() {
    cancelAnimationFrame(animation);
    animation = undefined;
    if (!pending) return;
    const { event, target, point } = pending;
    pending = undefined;
    record(event, 'move', target, point);
  }

  window.addEventListener(
    'pointermove',
    (event) => {
      if (!event.isTrusted) return;
      pointer = { x: event.clientX, y: event.clientY };
      pending = { event, target: targetOf(event), point: pointer };
      animation ??= requestAnimationFrame(flush);
    },
    options,
  );
  window.addEventListener(
    'pointerout',
    (event) => {
      if (event.isTrusted && event.relatedTarget === null) {
        flush();
        pointer = null;
      }
    },
    options,
  );
  window.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted) return;
      flush();
      // The browser may use (0,0) for keyboard activation; it is not a pointer.
      const input = event.detail === 0 ? 'keyboard' : 'pointer';
      if (input === 'pointer') pointer = { x: event.clientX, y: event.clientY };
      record(
        event,
        'click',
        targetOf(event),
        input === 'pointer' ? pointer : null,
        { input },
      );
    },
    options,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        !event.isTrusted ||
        event.repeat ||
        (event.key !== 'Enter' && event.key !== ' ')
      )
        return;
      const target = targetOf(event);
      if (
        !(target instanceof Element) ||
        !target.matches(control) ||
        target.matches(
          'textarea,[contenteditable],input:not([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"])',
        )
      )
        return;
      // Custom widgets can handle activation without firing a DOM click.
      flush();
      record(event, 'key', target, null, { input: 'keyboard' });
    },
    options,
  );
  window.addEventListener(
    'scrollend',
    (event) => {
      if (!event.isTrusted) return;
      flush();
      const target = event.target;
      const scroll =
        target === document
          ? { x: window.scrollX, y: window.scrollY }
          : { x: target.scrollLeft, y: target.scrollTop };
      record(event, 'scroll', target, pointer, { scroll });
    },
    options,
  );
  globalThis[stop] = () => {
    listeners.abort();
    flush();
    delete globalThis[stop];
  };
}

export async function observeActions(session, events) {
  // Both domains must be enabled for isolated-world bindings after navigation.
  await Promise.all([
    session.send('Page.enable'),
    session.send('Runtime.enable'),
  ]);
  const receive = ({ name, payload }) => {
    if (name === bindingName) events.push(JSON.parse(payload));
  };
  await session.send('Runtime.addBinding', {
    name: bindingName,
    executionContextName: worldName,
  });
  session.on('Runtime.bindingCalled', receive);
  const { identifier } = await session.send(
    'Page.addScriptToEvaluateOnNewDocument',
    {
      worldName,
      source: `(${observeDocument})(${geometry}, ${JSON.stringify(bindingName)}, ${JSON.stringify(stopName)})`,
      runImmediately: true,
    },
  );
  return async () => {
    try {
      await session.send('Page.removeScriptToEvaluateOnNewDocument', {
        identifier,
      });
      const {
        frameTree: { frame },
      } = await session.send('Page.getFrameTree');
      const { executionContextId } = await session.send(
        'Page.createIsolatedWorld',
        {
          frameId: frame.id,
          worldName,
        },
      );
      await session.send('Runtime.evaluate', {
        contextId: executionContextId,
        expression: `globalThis[${JSON.stringify(stopName)}]?.()`,
      });
    } finally {
      session.off('Runtime.bindingCalled', receive);
    }
  };
}

export async function markTarget(page, target, label) {
  const fail = (reason) =>
    new Error(`Mark ${JSON.stringify(label)}: ${reason}`);
  if (target.page() !== page) throw fail('target belongs to a different page');
  const hits = await target.elementHandles();
  try {
    if (!hits.length) throw fail('target is missing or detached');
    if (hits.length !== 1) throw fail('target matches multiple elements');
    const [element] = hits;
    if ((await element.ownerFrame()) !== page.mainFrame())
      throw fail('target is detached or belongs to a subframe');
    const measure = async () => {
      try {
        const result = await element.evaluate(geometry, true);
        return {
          kind: 'mark',
          label,
          ...result,
          pointer: null,
        };
      } catch (error) {
        if (
          /context was destroyed|cannot find context|navigation|detached/i.test(
            error.message,
          )
        )
          throw fail('target became stale during navigation or detachment');
        throw error;
      }
    };
    let event = await measure();
    if (event.reason === 'outside the visible clip') {
      try {
        await element.scrollIntoViewIfNeeded({ timeout: 1500 });
      } catch (error) {
        if (/not attached|detached|context|navigation/i.test(error.message))
          throw fail('target became stale while scrolling');
        if (error.name !== 'TimeoutError') throw error;
      }
      event = await measure();
    }
    if (!event.visibleRect) throw fail(event.reason);
    return event;
  } finally {
    await Promise.all(hits.map((element) => element.dispose()));
  }
}

export function shotActions(events, start, end) {
  return events
    .sort((left, right) => left.at - right.at)
    .flatMap(({ at, ...action }) => {
      const seconds = (at - performance.timeOrigin) / 1000;
      return seconds < start || seconds > end
        ? []
        : [{ ...action, time: +(seconds - start).toFixed(6) }];
    });
}
