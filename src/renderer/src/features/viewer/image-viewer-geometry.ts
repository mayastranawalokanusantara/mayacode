export type ImageOffset = {
  x: number;
  y: number;
};

export type ImageSize = {
  width: number;
  height: number;
};

export const MIN_IMAGE_SCALE = 0.5;
export const MAX_IMAGE_SCALE = 4;
export const IMAGE_SCALE_STEP = 0.25;

export function clampImageScale(value: number): number {
  const stepped = Math.round(value / IMAGE_SCALE_STEP) * IMAGE_SCALE_STEP;
  const clamped = Math.min(MAX_IMAGE_SCALE, Math.max(MIN_IMAGE_SCALE, stepped));
  return Number(clamped.toFixed(2));
}

function clampAxis(value: number, limit: number): number {
  const clamped = Math.min(limit, Math.max(-limit, value));
  return clamped === 0 ? 0 : clamped;
}

export function clampImageOffset(
  offset: ImageOffset,
  stage: ImageSize,
  content: ImageSize,
  scale: number,
): ImageOffset {
  const maxX = Math.max(0, (content.width * scale - stage.width) / 2);
  const maxY = Math.max(0, (content.height * scale - stage.height) / 2);
  return {
    x: clampAxis(offset.x, maxX),
    y: clampAxis(offset.y, maxY),
  };
}
