'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Swords } from 'lucide-react';
import { useAnimations } from '@/lib/motion';

const STEP_MS = 700;

/**
 * 3, 2, 1 before a battle. `start` runs when the count ends, never before, so
 * the server's clock starts after it and nobody loses time by watching.
 */
export function useBattleCountdown() {
  const { on } = useAnimations();
  const [count, setCount] = useState<number | null>(null);
  const next = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (count === null) return;
    const timer = window.setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(null);
      next.current?.();
    }, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [count]);

  const begin = useCallback(
    (start: () => void) => {
      if (!on) {
        start();
        return;
      }
      next.current = start;
      setCount(3);
    },
    [on],
  );

  return { begin, count, on };
}

/** Covers the screen during the count, then says Go while the questions load. */
export function BattleCountdown({ count, loading, title }: { count: number | null; loading: boolean; title: string }) {
  if (count === null && !loading) return null;
  return createPortal(
    <div
      role="status"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-brand px-6 text-center text-white dark:bg-[hsl(208,70%,16%)]"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent2-400 text-brand-700">
        <Swords className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-4 max-w-xs text-balance font-display text-lg font-bold">{title}</p>
      <p key={count ?? 'go'} className="count-pop mt-4 font-display text-[120px] font-extrabold leading-none tabular-nums text-accent2-300">
        {count ?? 'Go!'}
      </p>
      <p className="mt-5 text-sm text-white/70">{count === null ? 'Opening your questions…' : 'Same questions for both of you. Be quick and correct.'}</p>
    </div>,
    document.body,
  );
}
