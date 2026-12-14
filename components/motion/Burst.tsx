'use client';

import { useEffect, useState, type CSSProperties } from 'react';

const COLOURS = ['#54CD98', '#FBBF24', '#FFFFFF', '#7DD3FC', '#FB7185'];
const LASTS_MS = 1900;

/** Pieces thrown up and out from the middle of the box, then gone from the page. */
export default function Burst() {
  const [live, setLive] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setLive(false), LASTS_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!live) return null;

  // Fewer pieces on phones with little memory.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const count = memory <= 2 ? 12 : 22;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden [contain:strict]">
      {Array.from({ length: count }, (_, index) => {
        const side = index % 2 === 0 ? 1 : -1;
        const spread = ((index * 37) % 100) / 100;
        const style = {
          left: '50%',
          top: '45%',
          backgroundColor: COLOURS[index % COLOURS.length],
          '--burst-x': `${side * (30 + spread * 150)}px`,
          '--burst-up': `${-50 - ((index * 53) % 90)}px`,
          '--burst-down': `${90 + ((index * 29) % 110)}px`,
          '--burst-turn': `${side * (180 + spread * 420)}deg`,
          animationDelay: `${(index % 5) * 35}ms`,
        } as CSSProperties;
        return <span key={index} className="burst-piece" style={style} />;
      })}
    </div>
  );
}
