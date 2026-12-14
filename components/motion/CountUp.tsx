'use client';

import { useLayoutEffect, useState } from 'react';
import type { Phase } from '@/lib/motion';

/** A number that runs to its value. Screen readers only hear the final one. */
export default function CountUp({ to, from = 0, phase, ms = 1100 }: { to: number; from?: number; phase: Phase; ms?: number }) {
  const [value, setValue] = useState(to);

  useLayoutEffect(() => {
    if (phase === 'still') {
      setValue(to);
      return;
    }
    setValue(from);
    if (phase !== 'play') return;
    let frame = 0;
    let begun: number | null = null;
    const step = (now: number) => {
      begun ??= now;
      const part = Math.min(1, (now - begun) / ms);
      setValue(Math.round(from + (to - from) * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [phase, from, to, ms]);

  return (
    <>
      <span aria-hidden>{value}</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
