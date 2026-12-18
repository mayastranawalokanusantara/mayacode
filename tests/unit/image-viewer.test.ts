import { describe, expect, it } from 'vitest';
import {
  IMAGE_SCALE_STEP,
  MAX_IMAGE_SCALE,
  MIN_IMAGE_SCALE,
  clampImageOffset,
  clampImageScale,
} from '../../src/renderer/src/features/viewer/image-viewer-geometry';

describe('image viewer geometry', () => {
  it('clamps zoom steps between the minimum and maximum scale', () => {
    expect(clampImageScale(1 + IMAGE_SCALE_STEP)).toBe(1.25);
    expect(clampImageScale(9)).toBe(MAX_IMAGE_SCALE);
    expect(clampImageScale(0.1)).toBe(MIN_IMAGE_SCALE);
  });

  it('prevents panning while the image fits inside the stage', () => {
    const offset = clampImageOffset(
      { x: 120, y: -80 },
      { width: 900, height: 700 },
      { width: 640, height: 360 },
      1,
    );
    expect(offset).toEqual({ x: 0, y: 0 });
  });

  it('clamps panning to the visible image overflow while zoomed', () => {
    const stage = { width: 700, height: 500 };
    const content = { width: 640, height: 360 };
    expect(clampImageOffset({ x: 500, y: -900 }, stage, content, 2)).toEqual({ x: 290, y: -110 });
    expect(clampImageOffset({ x: -500, y: 900 }, stage, content, 2)).toEqual({ x: -290, y: 110 });
    expect(clampImageOffset({ x: 140, y: -60 }, stage, content, 2)).toEqual({ x: 140, y: -60 });
  });
});
