'use client';

import { useEffect, useRef, useState } from 'react';

const TIME = 600;

/** When the number changes, it counts from the old one to the new one */
export function useCounting(target: number | undefined) {
  const [shown, setShown] = useState(target);
  const before = useRef(target);
  useEffect(() => {
    const start = before.current;
    before.current = target;
    if (target === undefined || start === undefined || start === target || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target);
      return;
    }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, Math.max(0, (now - began) / TIME));
      const eased = 1 - (1 - part) ** 3;
      setShown(part < 1 ? Math.round((start + (target - start) * eased) * 100) / 100 : target);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown ?? target;
}
