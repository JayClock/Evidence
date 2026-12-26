import { describe, expect, it } from 'vitest';
import { computeCameraFollow, computeReadingViewport } from './cameraFollow.js';
const input = {
  mode: 'auto' as const,
  workObjectBox: { x: 250, y: 200, width: 100, height: 80 },
  actorBox: null,
  viewport: { x: 0, y: 0, width: 1000, height: 800, zoom: 1 },
  speed: 1,
  isPlaybackStart: false,
  reducedMotion: false,
};
describe('computeCameraFollow', () => {
  it('stays still inside the safe area, including when the actor is too far away', () => {
    expect(
      computeCameraFollow({
        ...input,
        actorBox: { ...input.workObjectBox, x: 2200 },
      }).action,
    ).toBe('none');
    expect(
      computeCameraFollow({
        ...input,
        actorBox: { ...input.workObjectBox, y: 10 },
        speed: 2,
      }),
    ).toMatchObject({
      action: 'pan',
      duration: 220,
      center: { x: 300, y: 145 },
    });
    expect(
      computeCameraFollow({
        ...input,
        workObjectBox: { ...input.workObjectBox, y: 750 },
        speed: 5,
      }).duration,
    ).toBe(120);
  });
  it('zooms in on playback start, fitting the union when 0.75 would clip it', () => {
    const start = {
      ...input,
      viewport: { ...input.viewport, zoom: 0.3 },
      isPlaybackStart: true,
    };
    expect(computeCameraFollow(start)).toMatchObject({
      action: 'pan_and_zoom',
      zoom: 0.75,
      duration: 360,
    });
    expect(
      computeCameraFollow({
        ...start,
        workObjectBox: { ...input.workObjectBox, width: 2000 },
      }).zoom,
    ).toBeCloseTo(872 / 2000);
  });
  it('compensates a long jump, respects reduced motion and yields to manual control', () => {
    const jump = {
      ...input,
      workObjectBox: { ...input.workObjectBox, x: 2000 },
      reducedMotion: true,
    };
    expect(computeCameraFollow(jump)).toMatchObject({
      action: 'pan',
      zoom: 1,
      duration: 0,
      pacingBonusMs: 400,
    });
    expect(computeCameraFollow({ ...jump, mode: 'manual' })).toEqual({
      action: 'none',
      duration: 0,
      pacingBonusMs: 0,
    });
  });
});

describe('computeReadingViewport', () => {
  it('includes the closest related card that fits at reading size', () => {
    const receipt = { x: 3600, y: 160, width: 220, height: 104 };
    const viewport = { x: 0, y: 0, width: 320, height: 480, zoom: 0.29 };
    const target = computeReadingViewport(viewport, receipt, [
      { x: 3370, y: 160, width: 180, height: 64 },
      { x: 3630, y: 410, width: 180, height: 64 },
      { x: 3630, y: 300, width: 180, height: 64 },
    ]);
    expect(target).toEqual({ x: -3550, y: -46, zoom: 1 });
  });

  it('pans only as far as needed at the current reading zoom', () => {
    const viewport = { x: 0, y: 0, width: 320, height: 480, zoom: 1 };
    const receipt = { x: 250, y: 200, width: 100, height: 80 };
    const target = computeReadingViewport(viewport, receipt);
    expect(target).toEqual({ x: -46, y: 0, zoom: 1 });
    expect(computeReadingViewport({ ...viewport, ...target }, receipt)).toEqual(
      target,
    );
  });

  it('keeps an oversized receipt centered at the minimum reading zoom', () => {
    const viewport = { x: 0, y: 0, width: 320, height: 280, zoom: 0.29 };
    const receipt = { x: 3600, y: 160, width: 1200, height: 700 };
    const target = computeReadingViewport(viewport, receipt);
    expect(target.zoom).toBe(0.75);
    expect(target.x + (receipt.x + receipt.width / 2) * target.zoom).toBe(160);
    expect(target.y + (receipt.y + receipt.height / 2) * target.zoom).toBe(117);
  });
});
