import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'mayacode.chat-rail-width';
const DEFAULT_RAIL_WIDTH = 440;

type RailLimits = {
  min: number;
  max: number;
};

function railLimits(): RailLimits {
  const half = Math.floor(window.innerWidth / 2);
  return { min: Math.min(DEFAULT_RAIL_WIDTH, half), max: half };
}

function clampWidth(value: number, limits: RailLimits): number {
  return Math.min(limits.max, Math.max(limits.min, Math.round(value)));
}

function storedWidth(limits: RailLimits): number {
  try {
    const stored = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? clampWidth(stored, limits) : limits.min;
  } catch {
    return limits.min;
  }
}

export function useChatRailWidth(): {
  width: number;
  min: number;
  max: number;
  update: (value: number) => void;
  commit: (value: number) => void;
} {
  const [limits, setLimits] = useState<RailLimits>(railLimits);
  const [width, setWidth] = useState(() => {
    const initial = railLimits();
    return storedWidth(initial);
  });

  useEffect(() => {
    const onResize = (): void => {
      const next = railLimits();
      setLimits(next);
      setWidth((current) => clampWidth(current, next));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const update = useCallback((value: number) => {
    setWidth(clampWidth(value, railLimits()));
  }, []);

  const commit = useCallback((value: number) => {
    const next = clampWidth(value, railLimits());
    setWidth(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      /* layout persistence is best effort */
    }
  }, []);

  return { width, min: limits.min, max: limits.max, update, commit };
}
