import { describe, expect, it } from 'vitest';
import { placeStoryCallout } from './calloutPlacement.js';
const input = {
  anchorBox: { x: 200, y: 200, width: 80, height: 60 },
  calloutWorldSize: { width: 100, height: 50 },
  zoom: 1,
  hasTopActions: true,
  obstacles: [],
  safeViewportWorldRect: { x: 0, y: 0, width: 500, height: 500 },
};
describe('placeStoryCallout', () => {
  it('prefers bottom on ties and clears the top actions when the bottom is occupied', () => {
    const bottom = placeStoryCallout(input);
    expect(bottom).toEqual({
      side: 'bottom',
      rect: { x: 190, y: 272, width: 100, height: 50 },
      score: 0,
    });
    expect(
      placeStoryCallout({
        ...input,
        obstacles: [{ rect: bottom.rect!, weight: 10 }],
      }),
    ).toMatchObject({ side: 'top', rect: { y: 102 } });
  });
  it('uses an in-bounds side slot and docks when no readable slot remains', () => {
    const safeViewportWorldRect = { x: 0, y: 190, width: 500, height: 80 };
    expect(placeStoryCallout({ ...input, safeViewportWorldRect }).side).toBe(
      'right',
    );
    expect(
      placeStoryCallout({
        ...input,
        safeViewportWorldRect,
        zoom: 0.25,
        calloutWorldSize: { width: 800, height: 400 },
      }),
    ).toMatchObject({ side: 'docked', rect: null });
  });
});
