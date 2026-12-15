import assert from 'node:assert/strict';
import { test } from 'node:test';
import { motionViolations } from './check-desktop-motion.mjs';

const check = (source) =>
  motionViolations('apps/desktop/src/renderer/View.tsx', source);

test('rejects legacy, variant-prefixed and arbitrary motion without blocking zoom cursors', () => {
  assert.equal(
    check(
      'className="cursor-zoom-in cursor-zoom-out duration-(--duration-state)"',
    ).length,
    0,
  );
  assert.equal(
    check(
      'className="motion-safe:data-[state=open]:zoom-in-95 hover:backdrop-blur-sm [&>*]:blur-in-[2px] transition-all"',
    ).length,
    4,
  );
  assert.equal(
    check(
      'className="duration-100 duration-150 duration-200 duration-300 duration-[120ms] ease-[cubic-bezier(0,0,1,1)]"',
    ).length,
    6,
  );
  assert.equal(
    check('className="transition-[opacity,top] motion-safe:animate-pulse"')
      .length,
    2,
  );
  assert.equal(
    check('className="transition-[border-color,opacity]"').length,
    0,
  );
});

test('only permits an opt-in pulse on loading skeletons and rejects CSS layout transitions', () => {
  const skeleton = 'libs/desktop/ui-kit/src/components/skeleton/Skeleton.tsx';
  assert.equal(
    motionViolations(skeleton, 'className="motion-safe:animate-pulse"').length,
    0,
  );
  assert.equal(
    motionViolations(skeleton, 'className="animate-pulse"').length,
    1,
  );
  assert.equal(
    motionViolations(
      'motion.css',
      '  transition: opacity var(--duration-state), width var(--duration-panel);',
    ).length,
    1,
  );
  assert.equal(
    motionViolations(
      'motion.css',
      '  transition: grid-template-rows var(--duration-disclosure);',
    ).length,
    0,
  );
});
