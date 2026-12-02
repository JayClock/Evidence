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
  it('prefers bottom on ties and clears the top actions when the bottom is occupied', async () => {
    const bottom = await placeStoryCallout(input);
    expect(bottom).toEqual({
      side: 'bottom',
      rect: { x: 190, y: 272, width: 100, height: 50 },
      score: 0,
    });
    expect(
      await placeStoryCallout({
        ...input,
        obstacles: [{ rect: bottom.rect!, weight: 10 }],
      }),
    ).toMatchObject({ side: 'top', rect: { y: 102 } });
  });
  it('slides along the anchored side to fit the world viewport at the edge', async () => {
    expect(
      await placeStoryCallout({
        ...input,
        anchorBox: { ...input.anchorBox, x: 305 },
        zoom: 2,
        safeViewportWorldRect: { x: -150, y: 125, width: 500, height: 300 },
      }),
    ).toEqual({
      side: 'bottom',
      rect: { x: 250, y: 266, width: 100, height: 50 },
      score: 0,
    });
  });

  it('avoids a heavily weighted actor ahead of a larger incidental overlap', async () => {
    expect(
      await placeStoryCallout({
        ...input,
        obstacles: [
          { rect: { x: 190, y: 272, width: 10, height: 50 }, weight: 10 },
          { rect: { x: 190, y: 102, width: 100, height: 50 }, weight: 0.5 },
          { rect: { x: 88, y: 205, width: 100, height: 50 }, weight: 4 },
          { rect: { x: 292, y: 205, width: 100, height: 50 }, weight: 4 },
        ],
      }),
    ).toMatchObject({ side: 'top', score: 2500 });
  });

  it('uses an in-bounds side slot and docks when no readable slot remains', async () => {
    const safeViewportWorldRect = { x: 0, y: 190, width: 500, height: 80 };
    expect(
      await placeStoryCallout({ ...input, safeViewportWorldRect }),
    ).toMatchObject({ side: 'right', score: 0 });
    expect(
      await placeStoryCallout({
        ...input,
        safeViewportWorldRect,
        zoom: 0.25,
        calloutWorldSize: { width: 800, height: 400 },
      }),
    ).toMatchObject({ side: 'docked', rect: null });
  });

  it('docks when every viewport slot overlaps an action', async () => {
    const placement = await placeStoryCallout({
      ...input,
      obstacles: [{ rect: input.safeViewportWorldRect, weight: 10 }],
    });
    expect(placement).toEqual({ side: 'docked', rect: null, score: 50000 });
  });
});
