import { describe, expect, it } from 'vitest';
import { computeCameraFollow } from './cameraFollow.js';
const input = {
  mode: 'auto' as const,
  workObjectBox: { x: 250, y: 200, width: 100, height: 80 },
  calloutBox: null,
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
        calloutBox: { ...input.workObjectBox, y: 750 },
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
